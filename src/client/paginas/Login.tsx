import { useState } from "react";
import { api } from "../api";

export function Login({ alEntrar }: { alEntrar: () => void }) {
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/api/login", { contrasena });
      alEntrar();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <form className="tarjeta login" onSubmit={entrar}>
      <h1>La Taberna</h1>
      <p>Rol en solitario con un director de juego de IA.</p>
      <input type="password" placeholder="Contraseña" value={contrasena} onChange={(e) => setContrasena(e.target.value)} autoFocus />
      <button type="submit">Entrar</button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
