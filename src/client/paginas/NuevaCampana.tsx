import { useEffect, useState } from "react";
import { api } from "../api";
import { NOMBRE_ATRIBUTO } from "../formato";
import type { Config, MundoResumen, ReglasD20 } from "../tipos";
import { reglasD20 } from "./FichaD20";

const ATRIBUTOS = ["agilidad", "corazon", "hierro", "sombra", "ingenio"] as const;
const AYUDA: Record<string, string> = {
  agilidad: "rapidez, sigilo, puntería",
  corazon: "valor, empatía, voluntad",
  hierro: "fuerza, aguante, combate cuerpo a cuerpo",
  sombra: "engaño, astucia, sigilo",
  ingenio: "conocimiento, observación, ingenio",
};

const repartoOk = (a: Record<string, number>) =>
  JSON.stringify(Object.values(a).sort((x, y) => y - x)) === JSON.stringify([3, 2, 2, 1, 1]);

export function NuevaCampana({ ir }: { ir: (r: string) => void }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [mundos, setMundos] = useState<MundoResumen[]>([]);
  const [mundoId, setMundoId] = useState("");
  const [titulo, setTitulo] = useState("");
  const [modelo, setModelo] = useState("claude-sonnet-5-5");
  const [reglas, setReglas] = useState<ReglasD20 | null>(null);
  const [arquetipo, setArquetipo] = useState("guerrero");
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [trasfondo, setTrasfondo] = useState("");
  const [voto, setVoto] = useState("");
  const [inventario, setInventario] = useState("");
  const [atributos, setAtributos] = useState<Record<string, number>>({ agilidad: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1 });
  const [tono, setTono] = useState("");
  const [letalidad, setLetalidad] = useState("media");
  const [lineas, setLineas] = useState("");
  const [velos, setVelos] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void api.get<Config>("/api/config").then(setConfig);
    void reglasD20().then(setReglas);
    void api.get<MundoResumen[]>("/api/mundos").then((m) => {
      setMundos(m);
      if (m[0]) setMundoId(m[0].id);
    });
  }, []);

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!esD20 && !repartoOk(atributos)) return setError("Reparte los atributos como 3, 2, 2, 1 y 1.");
    setEnviando(true);
    try {
      const { id } = await api.post<{ id: string }>("/api/campanas", {
        mundoId,
        titulo: titulo || `La historia de ${nombre}`,
        modelo,
        sesionCero: { tono, letalidad, lineas, velos, temas: "" },
        personaje: {
          nombre,
          descripcion,
          trasfondo,
          ...(esD20 ? { arquetipo } : { atributos, votoInicial: voto }),
          inventario: inventario.split(",").map((s) => s.trim()).filter(Boolean),
        },
      });
      ir(`/partida/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };

  const mundo = mundos.find((m) => m.id === mundoId);
  const esD20 = mundo?.sistema_id === "d20";
  const arq = reglas?.arquetipos.find((a) => a.id === arquetipo);
  const nombreHab = (id: string) => reglas?.habilidades.find((h) => h.id === id)?.nombre ?? id;

  return (
    <form className="formulario" onSubmit={crear}>
      <h1>Nueva campaña</h1>

      <fieldset>
        <legend>Mundo</legend>
        <select value={mundoId} onChange={(e) => setMundoId(e.target.value)}>
          {mundos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </select>
        {mundo && <p className="nota">{mundo.descripcion}</p>}
        <label>
          Título de la campaña (opcional)
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} />
        </label>
      </fieldset>

      <fieldset>
        <legend>Personaje</legend>
        <label>
          Nombre
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={80} />
        </label>
        <label>
          Aspecto y personalidad
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2} maxLength={1000} />
        </label>
        <label>
          Trasfondo
          <textarea value={trasfondo} onChange={(e) => setTrasfondo(e.target.value)} rows={3} maxLength={2000} />
        </label>
        {esD20 ? (
          <>
            <p className="nota">Arquetipo: marca en qué es bueno tu personaje al empezar. Todas las habilidades mejoran con el uso.</p>
            <div className="arquetipos">
              {reglas?.arquetipos.map((a) => (
                <button type="button" key={a.id} className={`arquetipo ${a.id === arquetipo ? "elegido" : ""}`} onClick={() => setArquetipo(a.id)}>
                  <strong>{a.nombre}</strong>
                  <small>{a.descripcion}</small>
                </button>
              ))}
            </div>
            {arq && (
              <div className="detalle-arquetipo">
                <p>
                  <span className="nota">Destaca en:</span>{" "}
                  {Object.entries(arq.mods)
                    .filter(([, v]) => v > 0)
                    .sort((x, y) => y[1] - x[1])
                    .map(([h, v]) => `${nombreHab(h)} +${v}`)
                    .join(", ")}
                </p>
                <p>
                  <span className="nota">Flojea en:</span>{" "}
                  {Object.entries(arq.mods)
                    .filter(([, v]) => v < 0)
                    .map(([h, v]) => `${nombreHab(h)} ${v}`)
                    .join(", ")}
                </p>
                <p>
                  <span className="nota">Empieza con:</span> {arq.inventario.map((o) => o.nombre).join(", ")} y {arq.monedas} coronas.
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="nota">Atributos: reparte 3, 2, 2, 1 y 1.</p>
            <div className="atributos">
              {ATRIBUTOS.map((a) => (
                <label key={a} title={AYUDA[a]}>
                  {NOMBRE_ATRIBUTO[a]}
                  <select value={atributos[a]} onChange={(e) => setAtributos({ ...atributos, [a]: Number(e.target.value) })}>
                    {[1, 2, 3].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                  <small>{AYUDA[a]}</small>
                </label>
              ))}
            </div>
            {!repartoOk(atributos) && <p className="error">El reparto debe ser 3, 2, 2, 1 y 1.</p>}
            <label>
              Voto inicial (lo que has jurado conseguir)
              <input value={voto} onChange={(e) => setVoto(e.target.value)} required minLength={3} maxLength={200} placeholder="Encontrar a mi hermano desaparecido" />
            </label>
          </>
        )}
        <label>
          {esD20 ? "Objetos extra (opcional, separados por comas)" : "Equipo (separado por comas)"}
          <input value={inventario} onChange={(e) => setInventario(e.target.value)} />
        </label>
      </fieldset>

      <fieldset>
        <legend>Sesión cero</legend>
        <label>
          Tono que prefieres (opcional)
          <input value={tono} onChange={(e) => setTono(e.target.value)} placeholder="Misterio lento, poca acción" maxLength={300} />
        </label>
        <label>
          Letalidad
          <select value={letalidad} onChange={(e) => setLetalidad(e.target.value)}>
            <option value="baja">Baja</option>
            <option value="media">Media</option>
            <option value="alta">Alta</option>
          </select>
        </label>
        <label>
          Líneas (temas que no deben aparecer nunca)
          <input value={lineas} onChange={(e) => setLineas(e.target.value)} maxLength={500} />
        </label>
        <label>
          Velos (temas que pasan fuera de escena)
          <input value={velos} onChange={(e) => setVelos(e.target.value)} maxLength={500} />
        </label>
      </fieldset>

      <fieldset>
        <legend>Narrador</legend>
        <select value={modelo} onChange={(e) => setModelo(e.target.value)}>
          {config?.modelos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </select>
        <p className="nota">Puedes cambiarlo en cualquier momento durante la partida.</p>
      </fieldset>

      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={enviando || !mundoId}>
        {enviando ? "Creando…" : "Empezar"}
      </button>
    </form>
  );
}
