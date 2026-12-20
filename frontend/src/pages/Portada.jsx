import { Link } from 'react-router-dom';
import Icono from '../components/Icono.jsx';
import './portada.css';

// Portada pública: qué es PostLlave y acceso a la demo (sin datos reales de incidencias)
export default function Portada() {
  const Cta = ({ className = 'boton', children = 'Ver la demo' }) => <Link className={className} to="/entrar">{children}</Link>;

  return (
    <div className="portada">
      <header className="portada-barra">
        <img className="portada-logo" src="/logo-postllave.png" alt="PostLlave" width="132" height="55" />
        <nav>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#predictivo">Predictivo</a>
          <a href="#para-quien">Para quién</a>
        </nav>
        <Cta className="boton claro">Entrar</Cta>
      </header>

      <section className="heroe">
        <Edificio />
        <div className="heroe-texto">
          <span className="ceja">Asistente de postventa para inmobiliarias</span>
          <h1>Tu casa nueva, atendida antes de que falle</h1>
          <p>
            Reportas el problema con una foto y PostLlave revisa tu garantía, busca el maestro adecuado y te
            agenda la visita. Si el caso es delicado, lo decide una persona de postventa.
          </p>
          <div className="acciones">
            <Cta className="boton oscuro">Probar la demo</Cta>
            <a className="boton fantasma" href="#como-funciona">Cómo funciona</a>
          </div>
        </div>
      </section>

      <section className="cifras">
        <Cifra icono="shield" valor="3·5·10" sufijo="años" texto="Plazos de garantía calculados por vivienda desde la recepción" />
        <Cifra icono="documentation" valor="1" sufijo="cita" texto="Del manual de la vivienda en cada respuesta del asistente" />
        <Cifra icono="user-multi" valor="4" sufijo="partes" texto="Postventa, propietario, arrendatario y maestro, cada uno ve solo lo suyo" />
        <Cifra icono="time" valor="24/7" texto="Todos los días a las 8:00 revisa garantías, cobros y alertas" />
      </section>

      <section className="oscuro" id="como-funciona">
        <div className="seccion-cabecera">
          <span className="ceja">Cómo funciona</span>
          <h2>Del reclamo a la reparación, sin llamadas ni planillas</h2>
        </div>
        <ol className="pasos">
          <Paso icono="device-mobile" n="01" titulo="El propietario reporta">
            Cuenta qué falla y adjunta una foto, desde el celular.
          </Paso>
          <Paso icono="speech" n="02" titulo="El asistente lo revisa">
            Mira la foto, busca en el manual de la vivienda y propone quién lo repara y cuándo, citando la fuente.
          </Paso>
          <Paso icono="flowchart" n="03" titulo="Una persona decide lo delicado">
            Grietas de estructura, garantías vencidas o reparaciones caras pasan siempre por postventa.
          </Paso>
          <Paso icono="ok-sign" n="04" titulo="Se ejecuta y se cierra">
            El maestro llega a la hora agendada y cierra el trabajo con una foto. Al propietario le llega el aviso.
          </Paso>
        </ol>
      </section>

      <section className="dividida" id="predictivo">
        <div>
          <span className="ceja">Mantenimiento predictivo</span>
          <h2>Avisa antes de que el problema llegue como reclamo</h2>
          <p>
            Cada día el asistente revisa garantías por vencer, mantenciones que tocan y lecturas de sensores. Tres días de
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
          <Rol icono="office-branch" titulo="Inmobiliaria" texto="Ve lo que el asistente resolvió solo y lo que espera su decisión. Cada corrección le enseña." />
          <Rol icono="wrench" titulo="Constructora y subcontratistas" texto="Visitas con el diagnóstico listo, dirección y horario. Cierre con foto desde el celular." />
          <Rol icono="home" titulo="Propietario" texto="Garantías vigentes, reporte en un minuto, visita agendada y el estado de sus arriendos." />
        </div>
      </section>

      <section className="pila-tecnica">
        <span className="ceja">Construido con</span>
        <ul>
          <li>React + Vite</li><li>Java · Javalin</li><li>Supabase · Postgres</li><li>Vercel</li><li>Ruby · RubyLLM</li><li>Gemini</li>
        </ul>
      </section>

      <section className="cierre-cta">
        <img className="cierre-robot" src="/llavi.png" alt="" width="120" height="168" />
        <h2>Pruébalo como propietario, postventa o maestro</h2>
        <Cta className="boton claro">Entrar a la demo</Cta>
      </section>

      <footer className="portada-pie">
        <img className="portada-logo" src="/logo-postllave.png" alt="PostLlave" width="110" height="46" />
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

// Torre celeste cristal puramente decorativa: una sola ventana transiciona entre rojo, ámbar y verde
const VENTANA_DECORATIVA = { lado: 'der', col: 2, fila: 10 };

function Edificio() {
  const pisos = Array.from({ length: 22 }, (_, i) => 40 + i * 30);
  const anchoDer = 190 / 6;
  const colIzq = Array.from({ length: 6 }, (_, i) => 120 + (i + 1) * 30);
  const colDer = Array.from({ length: 5 }, (_, i) => 330 + (i + 1) * anchoDer);
  const yIzq = (x) => 120 - ((x - 120) * 60) / 210;
  const yDer = (x) => 60 + ((x - 330) * 80) / 190;

  const celda = ({ lado, col, fila }) => {
    const k0 = 40 + fila * 30;
    const k1 = k0 + 30;
    if (lado === 'izq') {
      const x0 = 120 + col * 30;
      const x1 = x0 + 30;
      return {
        points: `${x0},${yIzq(x0) + k0} ${x1},${yIzq(x1) + k0} ${x1},${yIzq(x1) + k1} ${x0},${yIzq(x0) + k1}`,
        cx: (x0 + x1) / 2,
        cy: (yIzq(x0) + yIzq(x1)) / 2 + k0 + 15,
      };
    }
    const x0 = 330 + col * anchoDer;
    const x1 = x0 + anchoDer;
    return {
      points: `${x0},${yDer(x0) + k0} ${x1},${yDer(x1) + k0} ${x1},${yDer(x1) + k1} ${x0},${yDer(x0) + k1}`,
      cx: (x0 + x1) / 2,
      cy: (yDer(x0) + yDer(x1)) / 2 + k0 + 15,
    };
  };

  const ventana = celda(VENTANA_DECORATIVA);

  return (
    <svg className="edificio" viewBox="0 0 600 760" aria-hidden="true" preserveAspectRatio="xMaxYMax slice">
      <defs>
        <linearGradient id="vidrioIzq" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#DCEFF9" />
          <stop offset="52%" stopColor="#A6D4EB" />
          <stop offset="100%" stopColor="#77B4D6" />
        </linearGradient>
        <linearGradient id="vidrioDer" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stopColor="#89C0DE" />
          <stop offset="55%" stopColor="#5895BC" />
          <stop offset="100%" stopColor="#3B769E" />
        </linearGradient>
        <linearGradient id="reflejoVidrio" x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0%" stopColor="white" stopOpacity="0.38" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <clipPath id="clipIzq">
          <polygon points="120,760 120,120 330,60 330,760" />
        </clipPath>
        <clipPath id="clipDer">
          <polygon points="330,60 520,140 520,760 330,760" />
        </clipPath>
      </defs>

      <polygon points="120,760 120,120 330,60 330,760" className="cara-izq" />
      <polygon points="330,60 520,140 520,760 330,760" className="cara-der" />

      <g clipPath="url(#clipIzq)">
        <polygon points="110,360 340,180 340,290 110,470" className="reflejo-banda" />
        <polygon points="110,560 340,390 340,445 110,615" className="reflejo-banda" opacity="0.65" />
      </g>
      <g clipPath="url(#clipDer)">
        <polygon points="320,250 530,110 530,210 320,350" className="reflejo-banda" opacity="0.5" />
        <polygon points="320,510 530,380 530,450 320,580" className="reflejo-banda" opacity="0.35" />
      </g>

      <g className="lineas-izq">
        {pisos.map((k) => <line key={`pi-${k}`} x1="120" y1={120 + k} x2="330" y2={60 + k} />)}
        {colIzq.map((x) => <line key={`ci-${x}`} x1={x} y1={yIzq(x)} x2={x} y2="760" />)}
      </g>
      <g className="lineas-der">
        {pisos.map((k) => <line key={`pd-${k}`} x1="330" y1={60 + k} x2="520" y2={140 + k} />)}
        {colDer.map((x) => <line key={`cd-${x}`} x1={x} y1={yDer(x)} x2={x} y2="760" />)}
      </g>

      <line x1="330" y1="60" x2="330" y2="760" className="arista-central" />
      <polygon points="120,760 120,120 330,60 520,140 520,760" className="borde-torre" />

      <g>
        <polygon points={ventana.points} className="ventana-alerta" />
        <circle cx={ventana.cx} cy={ventana.cy} r="18" className="pulso" />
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