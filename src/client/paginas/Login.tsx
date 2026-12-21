import { useState } from "react";
import { api } from "../api";
import { Estampa } from "../arte/Estampa";
import { usarLuz } from "../luz";
import { luzDeReloj } from "../preferencias";

export function Login({ alEntrar }: { alEntrar: () => void }) {
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const luz = luzDeReloj();
  usarLuz(luz);
  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    try {
      await api.post("/api/login", { contrasena });
      alEntrar();
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  };
  return (
    <div className="puerta">
      <Estampa viva escena="pueblo" luz={luz} semilla="La Taberna" nieve />
      <form onSubmit={entrar}>
        <h1>La Taberna</h1>
        <p>Una mesa, un dado y una historia que solo cuentas tú.</p>
        <div className="campo-puerta">
          <input id="contrasena" type="password" aria-label="Contraseña" placeholder="Contraseña" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} autoFocus />
          <button type="submit" className="boton" disabled={enviando || !contrasena}>
            {enviando ? "Abriendo…" : "Entrar"}
          </button>
        </div>
        {error && (
          <p className="aviso t-mal" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
