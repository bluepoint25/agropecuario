import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icono from '../components/Icono.jsx';
import './portada.css';

// Lo que Llavi va contando mientras la persona baja por la página
const PARADAS = [
  {
    icono: 'device-mobile',
    titulo: 'Reportas con una foto',
    texto: 'Desde el celular cuentas qué falla y adjuntas una foto. No hay que llamar ni llenar planillas.',
    dice: 'Cuéntame qué falla y mándame una foto. Con eso parto.',
  },
  {
    icono: 'documentation',
    titulo: 'Reviso tu garantía y el manual',
    texto: 'Busco en el manual de tu vivienda, veo si la garantía sigue vigente y propongo quién lo repara. Siempre digo de dónde saqué la respuesta.',
    dice: 'Leo el manual de tu casa y reviso los plazos de garantía: 3, 5 o 10 años.',
  },
  {
    icono: 'teams',
    titulo: 'Lo delicado lo decide una persona',
    texto: 'Grietas de estructura, garantías vencidas o reparaciones caras pasan siempre por el equipo de postventa. Cada corrección que hacen me enseña.',
    dice: 'Si es una grieta o un arreglo caro, no decido yo: se lo paso a postventa.',
  },
  {
    icono: 'calendar',
    titulo: 'El maestro llega y cierra con foto',
    texto: 'Agendo la visita en un horario libre del maestro, te aviso por WhatsApp o correo y el trabajo se cierra con una foto.',
    dice: 'Te aviso la hora de la visita y te confirmo cuando quede listo.',
  },
  {
    icono: 'notifications',
    titulo: 'Y te aviso antes de que falle',
    texto: 'Cada mañana a las 8:00 reviso garantías por vencer, mantenciones que tocan y sensores. Tres días de humedad alta se vuelven una alerta.',
    dice: 'Cada mañana reviso tu casa para avisarte antes de que algo falle.',
    grafico: true,
  },
];

export default function Portada() {
  const [activa, setActiva] = useState(-1);
  const recorrido = useRef(null);
  const guia = useRef(null);

  // Llavi cambia lo que dice según la parada que está a la vista
  useEffect(() => {
    const paradas = [...recorrido.current.querySelectorAll('.parada')];
    const obs = new IntersectionObserver(
      (entradas) => entradas.forEach((e) => e.isIntersecting && setActiva(Number(e.target.dataset.i))),
      { rootMargin: '-45% 0px -45% 0px' },
    );
    paradas.forEach((p) => obs.observe(p));
    return () => obs.disconnect();
  }, []);

  // Avance del líquido y leve giro de Llavi hacia el puntero (solo transform: corre en la GPU)
  useEffect(() => {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cuadro = 0;
    const alBajar = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        if (!recorrido.current) return;
        const r = recorrido.current.getBoundingClientRect();
        const avance = Math.min(1, Math.max(0, (window.innerHeight * 0.5 - r.top) / r.height));
        recorrido.current.style.setProperty('--avance', avance.toFixed(3));
      });
    };
    const alMover = (e) => {
      if (reducir || !guia.current) return;
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      guia.current.style.setProperty('--mirar-x', `${(x * 10).toFixed(1)}deg`);
      guia.current.style.setProperty('--mirar-y', `${(y * -6).toFixed(1)}deg`);
    };
    alBajar();
    window.addEventListener('scroll', alBajar, { passive: true });
    window.addEventListener('pointermove', alMover, { passive: true });
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener('scroll', alBajar);
      window.removeEventListener('pointermove', alMover);
    };
  }, []);

  const dice = activa < 0 ? 'Baja conmigo, te muestro cómo trabajo.' : PARADAS[activa].dice;

  return (
    <div className="portada">
      <header className="portada-barra">
        <Link to="/" aria-label="PostLlave, inicio"><img className="portada-logo" src="/logo-libre.png" alt="PostLlave" width="120" height="50" /></Link>
        <Link className="boton entrar" to="/entrar"><Icono nombre="user" tamano={16} />Entrar</Link>
      </header>

      <section className="heroe">
        <Liquido />
        <div className="heroe-texto">
          <h1>
            <span>Tu casa nueva,</span>
            <span>atendida antes</span>
            <span>de que falle</span>
          </h1>
          <p>
            PostLlave es el asistente de postventa de tu inmobiliaria. Recibe tus reclamos, revisa la garantía, agenda al
            maestro y te avisa antes de que algo se eche a perder.
          </p>
          <a className="bajar" href="#recorrido">
            <span>Baja para conocer a Llavi</span>
            <span className="bajar-flecha" aria-hidden="true" />
          </a>
        </div>
        <div className="heroe-robot" aria-hidden="true">
          <span className="heroe-sombra" />
          <span className="heroe-hola">¡Hola! Soy Llavi</span>
          <img src="/llavi-libre.png" alt="" width="190" height="287" />
        </div>
      </section>

      <section className="recorrido" id="recorrido" ref={recorrido} data-activa={activa}>
        <div className="guia" ref={guia}>
          <div className="globo" aria-live="polite" key={activa}>{dice}</div>
          <img className="guia-robot" src="/llavi-libre.png" alt="Llavi, el asistente de PostLlave" width="150" height="227" />
          <div className="guia-pasos" aria-hidden="true">
            {PARADAS.map((p, i) => <span key={p.titulo} className={i <= activa ? 'hecho' : ''} />)}
          </div>
        </div>

        <div className="tubo" aria-hidden="true"><span className="tubo-liquido" /></div>

        <ol className="paradas">
          {PARADAS.map((p, i) => (
            <li key={p.titulo} className={`parada${i === activa ? ' activa' : ''}`} data-i={i}>
              <span className="parada-icono"><Icono nombre={p.icono} tamano={24} /></span>
              <h2>{p.titulo}</h2>
              <p>{p.texto}</p>
              {p.grafico && <GraficoHumedad />}
            </li>
          ))}
        </ol>
      </section>

      <section className="cierre">
        <img src="/llavi-libre.png" alt="" width="110" height="166" />
        <h2>Entra con el correo que te dio tu inmobiliaria</h2>
        <p>Propietarios, arrendatarios, maestros y el equipo de postventa usan la misma plataforma. Cada uno ve solo lo suyo.</p>
        <Link className="boton claro" to="/entrar">Entrar a PostLlave</Link>
      </section>

      <Pie />
    </div>
  );
}

// Toda la información vive al pie: quién lo usa, cómo trabaja el asistente y qué necesita
function Pie() {
  return (
    <footer className="pie">
      <div className="pie-marca">
        <img src="/logo-libre.png" alt="PostLlave" width="150" height="62" />
        <p>Asistente de postventa y mantención para inmobiliarias. Hackathon CCHC 2026, desafío Agentes para la cadena de valor.</p>
      </div>

      <div className="pie-columnas">
        <section>
          <h2>Quién lo usa</h2>
          <ul>
            <li><Icono nombre="office-branch" /><span><strong>Inmobiliaria:</strong> ve lo que el asistente resolvió y lo que espera su decisión.</span></li>
            <li><Icono nombre="wrench" /><span><strong>Constructora y maestros:</strong> reciben la visita con diagnóstico, dirección y horario.</span></li>
            <li><Icono nombre="home" /><span><strong>Propietario:</strong> ve sus garantías, reporta en un minuto y sigue sus arriendos.</span></li>
            <li><Icono nombre="user" /><span><strong>Arrendatario:</strong> paga el arriendo y avisa fallas sin pasar por el dueño.</span></li>
          </ul>
        </section>

        <section>
          <h2>Cómo trabaja el asistente</h2>
          <ul>
            <li><Icono nombre="user-multi" /><span><strong>Está a cargo de postventa.</strong> El equipo de la inmobiliaria define sus reglas y responde por él.</span></li>
            <li><Icono nombre="time" /><span><strong>Actúa</strong> con cada reclamo nuevo, cada mañana a las 8:00 y cada hora hábil para cerrar visitas.</span></li>
            <li><Icono nombre="shield" /><span><strong>Llega solo hasta</strong> lo simple y barato. Estructura, garantías vencidas y montos altos los aprueba una persona.</span></li>
            <li><Icono nombre="gear" /><span><strong>Se corrige</strong> desde la bandeja: cada decisión cambiada queda guardada y ajusta sus próximas propuestas.</span></li>
          </ul>
        </section>

        <section>
          <h2>Qué necesita una empresa</h2>
          <ul>
            <li><Icono nombre="file" /><span>El manual de cada vivienda y su fecha de recepción.</span></li>
            <li><Icono nombre="teams" /><span>Los maestros con su especialidad y horario.</span></li>
            <li><Icono nombre="speech" /><span>Correo y WhatsApp para los avisos.</span></li>
            <li><Icono nombre="chart" /><span>Datos públicos de permisos de edificación y valor de la UF.</span></li>
          </ul>
        </section>
      </div>

      <div className="pie-base">
        <span>Hecho con React, Java, Ruby, Supabase y Gemini. Desplegado en Vercel.</span>
        <Link to="/entrar">Entrar</Link>
      </div>
    </footer>
  );
}

// Fondo líquido: manchas de la paleta que cambian de forma lentamente (sin filtros caros)
function Liquido() {
  return (
    <div className="liquido" aria-hidden="true">
      <span className="gota gota-violeta" />
      <span className="gota gota-magenta" />
      <span className="gota gota-naranja" />
      <svg className="ola" viewBox="0 0 1440 120" preserveAspectRatio="none">
        <path d="M0,64 C240,112 480,16 720,56 C960,96 1200,24 1440,60 L1440,120 L0,120 Z" />
      </svg>
    </div>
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
        <defs>
          <linearGradient id="relleno-humedad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c6007e" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#9b26b6" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="30" x2="500" y1={y(70)} y2={y(70)} className="umbral" />
        <text x="30" y={y(70) - 8} className="etiqueta">umbral 70%</text>
        <path d={`${ruta} L${x(6)},250 L${x(0)},250 Z`} fill="url(#relleno-humedad)" />
        <path d={ruta} className="linea" />
        {valores.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r="5" className={v > 70 ? 'punto fuera' : 'punto'} />
        ))}
      </svg>
      <figcaption><strong>84%</strong> de humedad en el baño de la Torre A, depto. 302. Alerta enviada a postventa.</figcaption>
    </figure>
  );
}
