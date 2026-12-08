import { FaGithub } from "react-icons/fa";
import { SoftHeader } from "@/components/SoftHeader";

const ERRORS: Record<string, string> = {
  denied: "Этот аккаунт GitHub не может редактировать архив.",
  state: "Вход прерван. Попробуй ещё раз.",
  github: "GitHub не подтвердил вход. Попробуй ещё раз.",
};

export function AdminLogin({ error }: { error?: string }) {
  return (
    <div className="soft admin-login">
      <SoftHeader current="/admin" />
      <main className="admin-login-card">
        <h1>Вход</h1>
        {error && <p className="admin-login-error" role="alert">{ERRORS[error] ?? ERRORS.github}</p>}
        <a className="admin-login-btn" href="/api/auth/login">
          <FaGithub size={20} aria-hidden /> Войти через GitHub
        </a>
      </main>
    </div>
  );
}
