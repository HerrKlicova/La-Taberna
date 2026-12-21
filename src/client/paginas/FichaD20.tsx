import { useEffect, useState } from "react";
import { api } from "../api";
import { sig } from "../formato";
import type { FichaD20, Pnj, ReglasD20 } from "../tipos";

let reglasCache: Promise<ReglasD20> | null = null;
export const reglasD20 = () => (reglasCache ??= api.get<ReglasD20>("/api/reglas/d20"));

const PESTANAS = [
  ["relaciones", "Relaciones"],
  ["habilidades", "Habilidades"],
  ["misiones", "Misiones"],
  ["inventario", "Inventario"],
] as const;
type Pestana = (typeof PESTANAS)[number][0];

const xpParaSubir = (nivel: number) => 30 * nivel;
const umbral = (mod: number) => Math.max(2, 4 + 2 * mod);

export function FichaD20Vista({ nombre, f, pnjs }: { nombre: string; f: FichaD20; pnjs: Pnj[] }) {
  const [pestana, setPestana] = useState<Pestana>("relaciones");
  const [reglas, setReglas] = useState<ReglasD20 | null>(null);
  useEffect(() => {
    void reglasD20().then(setReglas);
  }, []);
  const arquetipo = reglas?.arquetipos.find((a) => a.id === f.arquetipo)?.nombre ?? f.arquetipo;

  return (
    <div className="ficha-d20">
      <div className="cabeza-ficha">
        <h2>{nombre}</h2>
        <p className="nota">{arquetipo}</p>
      </div>
      <div className="barras">
        <Barra etiqueta="Vida" valor={f.vida} max={f.vidaMax} clase="vida" />
        <Barra etiqueta={`Nv. ${f.nivel}`} valor={f.xp} max={xpParaSubir(f.nivel)} clase="xp" />
        <p className="monedas">
          <span>Coronas</span> <strong>{f.monedas}</strong>
        </p>
        {f.condiciones.length > 0 && <p className="aviso">{f.condiciones.join(", ")}</p>}
      </div>
      <div className="pestanas" role="tablist">
        {PESTANAS.map(([id, txt]) => (
          <button key={id} role="tab" aria-selected={pestana === id} className={pestana === id ? "activa" : ""} onClick={() => setPestana(id)}>
            {txt}
          </button>
        ))}
      </div>
      {pestana === "relaciones" && <Relaciones pnjs={pnjs} />}
      {pestana === "habilidades" && <Habilidades f={f} reglas={reglas} />}
      {pestana === "misiones" && <Misiones f={f} />}
      {pestana === "inventario" && <Inventario f={f} />}
    </div>
  );
}

function Barra({ etiqueta, valor, max, clase }: { etiqueta: string; valor: number; max: number; clase: string }) {
  return (
    <div className={`barra-ficha ${clase}`}>
      <span>{etiqueta}</span>
      <div className="pista-barra">
        <div style={{ width: `${Math.max(0, Math.min(100, (valor / max) * 100))}%` }} />
      </div>
      <span>
        {valor}/{max}
      </span>
    </div>
  );
}

function Relaciones({ pnjs }: { pnjs: Pnj[] }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  if (pnjs.length === 0) return <p className="vacio">Aún no conoces a nadie.</p>;
  const orden = [...pnjs].sort((a, b) => (b.confianza ?? 0) - (a.confianza ?? 0));
  return (
    <ul className="relaciones">
      {orden.map((p) => (
        <li key={p.id} className={`rel rel-${p.relacion ?? "neutral"}`} onClick={() => setAbierto(abierto === p.id ? null : p.id)}>
          <div className="rel-cabeza">
            <strong>{p.nombre}</strong>
            <span className="rel-nivel">{p.relacion ?? "neutral"}</span>
          </div>
          <div className="confianza" title={`Confianza ${p.confianza ?? 0}`}>
            <div style={{ left: "50%", width: `${Math.abs(p.confianza ?? 0) / 2}%`, transform: (p.confianza ?? 0) < 0 ? "translateX(-100%)" : undefined }} />
          </div>
          {abierto === p.id && (
            <p className="rel-detalle">
              {p.descripcion}
              {p.estado && p.estado !== "vivo" ? ` (${p.estado})` : ""}
              <br />
              <small>
                {p.actitud} · en {p.ubicacion}
              </small>
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function Habilidades({ f, reglas }: { f: FichaD20; reglas: ReglasD20 | null }) {
  if (!reglas) return null;
  const grupos = [...new Set(reglas.habilidades.map((h) => h.grupo))];
  return (
    <div className="habilidades">
      {grupos.map((g) => (
        <section key={g}>
          <h3>{g}</h3>
          {reglas.habilidades
            .filter((h) => h.grupo === g)
            .map((h) => {
              const v = f.habilidades[h.id] ?? { mod: 0, usos: 0 };
              const u = umbral(v.mod);
              return (
                <div key={h.id} className="hab">
                  <span className={`mod ${v.mod > 0 ? "pos" : v.mod < 0 ? "neg" : ""}`}>{v.mod === 0 ? "0" : sig(v.mod)}</span>
                  <span className="hab-nombre">{h.nombre}</span>
                  <div className="pista-barra fina" title={`${v.usos}/${u} usos para mejorar`}>
                    <div style={{ width: `${(v.usos / u) * 100}%` }} />
                  </div>
                  <span className="usos">
                    {v.usos}/{u}
                  </span>
                </div>
              );
            })}
        </section>
      ))}
    </div>
  );
}

function Misiones({ f }: { f: FichaD20 }) {
  const [verHechas, setVerHechas] = useState(false);
  const activas = f.misiones.filter((m) => m.estado === "activa");
  const hechas = f.misiones.filter((m) => m.estado !== "activa");
  const lista = verHechas ? hechas : activas;
  return (
    <div className="misiones">
      <div className="fila-titulo">
        <h3>{verHechas ? `Terminadas (${hechas.length})` : `Activas (${activas.length})`}</h3>
        {hechas.length > 0 && (
          <button className="enlace" onClick={() => setVerHechas(!verHechas)}>
            {verHechas ? "Ver activas" : `Ver terminadas (${hechas.length})`}
          </button>
        )}
      </div>
      {lista.length === 0 && <p className="vacio">{verHechas ? "Ninguna." : "No tienes misiones activas."}</p>}
      {lista.map((m) => (
        <article key={m.id} className={`mision ${m.estado}`}>
          <h4>
            {m.titulo} <span className="xp">{m.xp} XP</span>
          </h4>
          {m.descripcion && <p className="desc">{m.descripcion}</p>}
          {m.objetivo && (
            <p>
              <span className="nota">Objetivo:</span> {m.objetivo}
            </p>
          )}
          {m.notas.length > 0 && (
            <ul>
              {m.notas.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}
          {m.estado !== "activa" && <p className="nota">{m.estado === "completada" ? "Completada" : "Fallida"}</p>}
        </article>
      ))}
    </div>
  );
}

const GRUPOS_OBJ: [string, string][] = [
  ["arma", "Armas"],
  ["armadura", "Armadura"],
  ["consumible", "Consumibles"],
  ["objeto", "Objetos"],
];

function Inventario({ f }: { f: FichaD20 }) {
  return (
    <div className="inventario-d20">
      {GRUPOS_OBJ.map(([tipo, titulo]) => {
        const objs = f.inventario.filter((o) => o.tipo === tipo);
        return (
          <section key={tipo}>
            <h3>{titulo}</h3>
            {objs.length === 0 ? (
              <p className="vacio">Nada.</p>
            ) : (
              objs.map((o, i) => (
                <div key={i} className={`objeto ${o.equipado ? "equipado" : ""}`}>
                  <strong>{o.nombre}</strong>
                  {o.equipado && <span className="etiqueta">Equipado</span>}
                  {o.detalle && <small>{o.detalle}</small>}
                </div>
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}
