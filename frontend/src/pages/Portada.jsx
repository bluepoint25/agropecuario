import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';
import Icono from '../components/Icono.jsx';
import './portada.css';

// Portada pública: qué es Garantía Viva y acceso a la demo
export default function Portada() {
  const { modo, entrar } = useAuth();
  const Cta = ({ className = 'boton', children = 'Ver la demo' }) =>
    modo === 'cognito' ? (
      <button className={className} onClick={() => entrar()}>Ingresar</button>
    ) : (
      <Link className={className} to="/entrar">{children}</Link>
    );

  return (
    <div className="portada">
      <header className="portada-barra">
        <span className="marca-texto">Garantía Viva</span>
        <nav>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#predictivo">Predictivo</a>
          <a href="#para-quien">Para quién</a>
        </nav>
        <Cta className="boton oscuro" />
      </header>

      <section className="heroe">
        <Edificio />
        <div className="heroe-texto">
          <span className="ceja">Agente de postventa · Track 03 CCHC</span>
          <h1>La postventa que se anticipa a las fallas</h1>
          <p>
            Cada reclamo se clasifica contra la garantía legal y el manual del propietario, se asigna al
            responsable y se agenda. Una persona aprueba solo cuando importa.
          </p>
          <div className="acciones">
            <Cta className="boton oscuro" />
            <a className="boton fantasma" href="#como-funciona">Cómo funciona</a>
          </div>
        </div>
      </section>

      <section className="cifras">
        <Cifra icono="shield" valor="3·5·10" sufijo="años" texto="Plazos de garantía calculados por vivienda desde la recepción" />
        <Cifra icono="documentation" valor="1" sufijo="cita" texto="Del manual del propietario en cada decisión del agente" />
        <Cifra icono="user-multi" valor="4" sufijo="roles" texto="Superadmin, admin, trabajador y cliente" />
        <Cifra icono="time" valor="24/7" texto="Revisión diaria de garantías, mantenciones y sensores" />
      </section>

      <section className="oscuro" id="como-funciona">
        <div className="seccion-cabecera">
          <span className="ceja">Cómo funciona</span>
          <h2>Del reclamo a la orden cerrada, sin planillas</h2>
        </div>
        <ol className="pasos">
          <Paso icono="device-mobile" n="01" titulo="El propietario reporta">
            Describe el problema y adjunta una foto desde su vivienda.
          </Paso>
          <Paso icono="speech" n="02" titulo="El agente clasifica">
            Claude lee la foto, busca en el manual y propone categoría, responsable y fecha, con la cita que lo respalda.
          </Paso>
          <Paso icono="flowchart" n="03" titulo="Las reglas deciden">
            Plazos legales y aprobación humana viven en código: estructura, rechazos o costos altos pasan por una persona.
          </Paso>
          <Paso icono="ok-sign" n="04" titulo="Se ejecuta y se cierra">
            La constructora o el subcontratista agenda la visita y cierra con foto de evidencia.
          </Paso>
        </ol>
      </section>

      <section className="dividida" id="predictivo">
        <div>
          <span className="ceja">Mantenimiento predictivo</span>
          <h2>Avisa antes de que el problema llegue como reclamo</h2>
          <p>
            Cada día el agente revisa garantías por vencer, mantenciones que tocan y lecturas de sensores. Tres días de
            humedad sobre el umbral se convierten en una alerta con su posible causa.
          </p>
          <ul className="lista-check">
            <li><Icono nombre="shield" />Garantías que vencen en menos de 30 días</li>
            <li><Icono nombre="wrench" />Mantenciones del propietario según cada equipo</li>
            <li><Icono nombre="notifications" />Sensores fuera de rango, con severidad</li>
          </ul>
        </div>
        <GraficoHumedad />
      </section>

      <section className="para-quien" id="para-quien">
        <div className="seccion-cabecera">
          <span className="ceja">Para quién</span>
          <h2>Una sola vista para toda la cadena</h2>
        </div>
        <div className="tarjetas-rol">
          <Rol icono="office-branch" titulo="Inmobiliaria" texto="Bandeja con lo que el agente resolvió solo y lo que espera tu decisión. Corregir enseña al agente." />
          <Rol icono="wrench" titulo="Constructora y subcontratistas" texto="Órdenes con diagnóstico, agenda de visitas y cierre con evidencia. Desempeño medido." />
          <Rol icono="home" titulo="Propietario" texto="Garantías vigentes, reporte en un minuto, respuesta con la cita del manual y calendario de mantención." />
        </div>
      </section>

      <section className="pila-tecnica">
        <span className="ceja">Construido con</span>
        <ul>
          <li>React + Vite</li><li>Java · Javalin</li><li>Supabase · Postgres</li><li>Vercel</li><li>Ruby · RubyLLM</li><li>Claude · Anthropic</li>
        </ul>
      </section>

      <section className="cierre-cta">
        <h2>Pruébalo con los cuatro roles</h2>
        <Cta className="boton claro">Entrar a la demo</Cta>
      </section>

      <footer className="portada-pie">
        <span className="marca-texto">Garantía Viva</span>
        <span>Hackathon CCHC 2026 · Agentes para la cadena de valor</span>
      </footer>
    </div>
  );
}

function Cifra({ icono, valor, sufijo, texto }) {
  return (
    <div className="cifra">
      <Icono nombre={icono} tamano={20} />
      <span className="cifra-valor">
        {valor}
        {sufijo && <small>{sufijo}</small>}
      </span>
      <span className="cifra-texto">{texto}</span>
    </div>
  );
}

function Paso({ icono, n, titulo, children }) {
  return (
    <li className="paso">
      <span className="paso-n"><Icono nombre={icono} tamano={20} />{n}</span>
      <h3>{titulo}</h3>
      <p>{children}</p>
    </li>
  );
}

function Rol({ icono, titulo, texto }) {
  return (
    <article className="rol">
      <Icono nombre={icono} tamano={24} />
      <h3>{titulo}</h3>
      <p>{texto}</p>
    </article>
  );
}

// Torre en perspectiva dibujada con líneas; una ventana marca una alerta de sensor
function Edificio() {
  const pisos = Array.from({ length: 22 }, (_, i) => 40 + i * 30);
  const colIzq = Array.from({ length: 6 }, (_, i) => 120 + (i + 1) * 30);
  const colDer = Array.from({ length: 5 }, (_, i) => 330 + (i + 1) * 31.6);
  const yIzq = (x) => 120 - ((x - 120) * 60) / 210;
  const yDer = (x) => 60 + ((x - 330) * 80) / 190;
  return (
    <svg className="edificio" viewBox="0 0 600 760" aria-hidden="true" preserveAspectRatio="xMaxYMax slice">
      <polygon points="120,760 120,120 330,60 330,760" className="cara-izq" />
      <polygon points="330,60 520,140 520,760 330,760" className="cara-der" />
      {pisos.map((k) => (
        <g key={k}>
          <line x1="120" y1={120 + k} x2="330" y2={60 + k} />
          <line x1="330" y1={60 + k} x2="520" y2={140 + k} />
        </g>
      ))}
      {colIzq.map((x) => <line key={x} x1={x} y1={yIzq(x)} x2={x} y2="760" />)}
      {colDer.map((x) => <line key={x} x1={x} y1={yDer(x)} x2={x} y2="760" />)}
      <polygon points="393.2,426.6 424.8,439.9 424.8,469.9 393.2,456.6" className="ventana-alerta" />
      <circle cx="409" cy="448" r="18" className="pulso" />
      <g className="globo" transform="translate(440 384)">
        <rect width="150" height="46" rx="3" />
        <text x="12" y="19">Torre A · 302</text>
        <text x="12" y="36" className="dato">Humedad 84% · alerta</text>
      </g>
    </svg>
  );
}

function GraficoHumedad() {
  const valores = [62, 66, 71, 79, 83, 84, 84];
  const x = (i) => 40 + i * 70;
  const y = (v) => 230 - (v - 50) * 5;
  const ruta = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  return (
    <figure className="grafico-portada">
      <svg viewBox="0 0 520 280" role="img" aria-label="Humedad del baño en los últimos 7 días, sobre el umbral desde el tercer día">
        <line x1="30" x2="500" y1={y(70)} y2={y(70)} className="umbral" />
        <text x="30" y={y(70) - 8} className="etiqueta">umbral 70%</text>
        <path d={`${ruta} L${x(6)},250 L${x(0)},250 Z`} className="area" />
        <path d={ruta} className="linea" />
        {valores.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r="5" className={v > 70 ? 'punto fuera' : 'punto'} />
        ))}
      </svg>
      <figcaption>
        <strong>84%</strong> humedad del baño · Torre A 302 · <span className="insignia mal">crítica</span>
      </figcaption>
    </figure>
  );
}
