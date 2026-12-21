import { useEffect, useState } from "react";
import { api } from "./api";
import { Convertir } from "./paginas/Convertir";
import { Juego } from "./paginas/Juego";
import { Lista } from "./paginas/Lista";
import { Login } from "./paginas/Login";
import { NuevaCampana } from "./paginas/NuevaCampana";

/** Navegación mínima por hash: #/, #/nueva, #/partida/<id> y #/partida/<id>/ficha. */
function useRuta(): [string, (r: string) => void] {
  const [ruta, setRuta] = useState(() => location.hash.slice(1) || "/");
  useEffect(() => {
    const f = () => {
      setRuta(location.hash.slice(1) || "/");
      scrollTo(0, 0);
    };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  return [ruta, (r) => (location.hash = r)];
}

export function App() {
  const [sesion, setSesion] = useState<{ autenticado: boolean; requiereContrasena: boolean } | null>(null);
  const [fallo, setFallo] = useState(false);
  const [ruta, ir] = useRuta();

  const comprobar = () =>
    api
      .get<{ autenticado: boolean; requiereContrasena: boolean }>("/api/sesion")
      .then((s) => {
        setSesion(s);
        setFallo(false);
      })
      .catch(() => setFallo(true));
  useEffect(() => {
    void comprobar();
  }, []);

  if (fallo)
    return (
      <div className="hueco-pagina">
        <p>La taberna no contesta. Puede que se esté reiniciando.</p>
        <button className="boton" onClick={() => void comprobar()}>
          Volver a llamar
        </button>
      </div>
    );
  if (!sesion) return <div className="hueco-pagina cargando">Abriendo…</div>;
  if (!sesion.autenticado) return <Login alEntrar={comprobar} />;

  if (ruta === "/nueva") return <NuevaCampana ir={ir} />;
  const conversion = /^\/partida\/([^/]+)\/ficha$/.exec(ruta);
  if (conversion) return <Convertir id={conversion[1]!} ir={ir} />;
  if (ruta.startsWith("/partida/")) return <Juego key={ruta} id={ruta.slice(9)} ir={ir} />;
  return (
    <Lista
      ir={ir}
      salir={
        sesion.requiereContrasena
          ? async () => {
              await api.post("/api/logout");
              await comprobar();
            }
          : undefined
      }
    />
  );
}
