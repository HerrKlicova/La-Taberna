import { useEffect, useState } from "react";
import { api } from "./api";
import { Login } from "./paginas/Login";
import { Lista } from "./paginas/Lista";
import { NuevaCampana } from "./paginas/NuevaCampana";
import { Juego } from "./paginas/Juego";

/** Navegación mínima por hash: #/, #/nueva, #/partida/<id>. */
function useRuta(): [string, (r: string) => void] {
  const [ruta, setRuta] = useState(() => location.hash.slice(1) || "/");
  useEffect(() => {
    const f = () => setRuta(location.hash.slice(1) || "/");
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  return [ruta, (r) => (location.hash = r)];
}

export function App() {
  const [sesion, setSesion] = useState<{ autenticado: boolean; requiereContrasena: boolean } | null>(null);
  const [ruta, ir] = useRuta();

  const comprobar = () => api.get<{ autenticado: boolean; requiereContrasena: boolean }>("/api/sesion").then(setSesion);
  useEffect(() => {
    void comprobar();
  }, []);

  if (!sesion) return <p className="centro">Cargando…</p>;
  if (!sesion.autenticado) return <Login alEntrar={comprobar} />;

  const salir = sesion.requiereContrasena
    ? async () => {
        await api.post("/api/logout");
        await comprobar();
      }
    : undefined;

  let pagina;
  if (ruta === "/nueva") pagina = <NuevaCampana ir={ir} />;
  else if (ruta.startsWith("/partida/")) pagina = <Juego id={ruta.slice(9)} ir={ir} />;
  else pagina = <Lista ir={ir} />;

  return (
    <>
      <header className="cabecera">
        <a href="#/" className="marca">
          La Taberna
        </a>
        {salir && (
          <button className="enlace" onClick={salir}>
            Salir
          </button>
        )}
      </header>
      <main>{pagina}</main>
    </>
  );
}
