package cl.garantiaviva.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.postgresql.util.PGobject;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Acceso a Postgres (Supabase) con SQL plano. Las filas salen como mapas con claves camelCase. */
final class Db {
    private final HikariDataSource ds;
    private final ObjectMapper json;
    private final ThreadLocal<Connection> enTx = new ThreadLocal<>();

    Db(String url, String usuario, String clave, ObjectMapper json) {
        this.json = json;
        HikariConfig c = new HikariConfig();
        c.setJdbcUrl(url);
        c.setUsername(usuario);
        c.setPassword(clave);
        // Pocas conexiones: corre como función y el pooler de Supabase hace el resto
        c.setMaximumPoolSize(Integer.parseInt(System.getenv().getOrDefault("DB_POOL", "3")));
        c.setMinimumIdle(0);
        c.setConnectionTimeout(10_000);
        c.setIdleTimeout(60_000);
        // El pooler en modo transacción no admite sentencias preparadas del lado del servidor
        c.addDataSourceProperty("prepareThreshold", "0");
        c.addDataSourceProperty("ApplicationName", "garantia-viva-api");
        this.ds = new HikariDataSource(c);
    }

    interface Trabajo<T> {
        T ejecutar() throws Exception;
    }

    /** Ejecuta varias sentencias en una transacción. */
    <T> T tx(Trabajo<T> trabajo) {
        if (enTx.get() != null) {
            return correr(trabajo);
        }
        try (Connection con = ds.getConnection()) {
            con.setAutoCommit(false);
            enTx.set(con);
            try {
                T r = trabajo.ejecutar();
                con.commit();
                return r;
            } catch (Exception e) {
                con.rollback();
                throw e instanceof RuntimeException re ? re : new RuntimeException(e);
            } finally {
                enTx.remove();
                con.setAutoCommit(true);
            }
        } catch (SQLException e) {
            throw new RuntimeException(e);
        }
    }

    private static <T> T correr(Trabajo<T> t) {
        try {
            return t.ejecutar();
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    List<Map<String, Object>> lista(String sql, Object... params) {
        return usar(con -> {
            try (PreparedStatement ps = preparar(con, sql, params); ResultSet rs = ps.executeQuery()) {
                List<Map<String, Object>> filas = new ArrayList<>();
                ResultSetMetaData md = rs.getMetaData();
                while (rs.next()) {
                    Map<String, Object> fila = new LinkedHashMap<>();
                    for (int i = 1; i <= md.getColumnCount(); i++) {
                        fila.put(camel(md.getColumnLabel(i)), valor(rs.getObject(i)));
                    }
                    filas.add(fila);
                }
                return filas;
            }
        });
    }

    Map<String, Object> uno(String sql, Object... params) {
        List<Map<String, Object>> l = lista(sql, params);
        return l.isEmpty() ? null : l.get(0);
    }

    int ejecutar(String sql, Object... params) {
        return usar(con -> {
            try (PreparedStatement ps = preparar(con, sql, params)) {
                return ps.executeUpdate();
            }
        });
    }

    private interface ConConexion<T> {
        T con(Connection c) throws SQLException;
    }

    private <T> T usar(ConConexion<T> f) {
        try {
            Connection actual = enTx.get();
            if (actual != null) return f.con(actual);
            try (Connection con = ds.getConnection()) {
                return f.con(con);
            }
        } catch (SQLException e) {
            throw new RuntimeException(e.getMessage(), e);
        }
    }

    private PreparedStatement preparar(Connection con, String sql, Object[] params) throws SQLException {
        PreparedStatement ps = con.prepareStatement(sql);
        for (int i = 0; i < params.length; i++) {
            Object p = params[i];
            if (p instanceof Map || p instanceof List) {
                // jsonb: el SQL lleva ?::jsonb
                try {
                    ps.setString(i + 1, json.writeValueAsString(p));
                } catch (Exception e) {
                    throw new SQLException(e);
                }
            } else {
                ps.setObject(i + 1, p);
            }
        }
        return ps;
    }

    private Object valor(Object v) {
        if (v == null) return null;
        if (v instanceof PGobject pg) {
            if ("jsonb".equals(pg.getType()) || "json".equals(pg.getType())) {
                try {
                    return pg.getValue() == null ? null : json.readValue(pg.getValue(), Object.class);
                } catch (Exception e) {
                    return pg.getValue();
                }
            }
            return pg.getValue();
        }
        if (v instanceof java.sql.Date d) return d.toLocalDate().toString();
        if (v instanceof Timestamp t) return t.toInstant().toString();
        if (v instanceof OffsetDateTime o) return o.withOffsetSameInstant(ZoneOffset.UTC).toInstant().toString();
        if (v instanceof BigDecimal b) return b.doubleValue();
        return v;
    }

    static String camel(String s) {
        StringBuilder sb = new StringBuilder();
        boolean subir = false;
        for (char ch : s.toCharArray()) {
            if (ch == '_') {
                subir = true;
            } else {
                sb.append(subir ? Character.toUpperCase(ch) : ch);
                subir = false;
            }
        }
        return sb.toString();
    }
}
