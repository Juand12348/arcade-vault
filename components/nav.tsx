"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession, type User } from "@/lib/session";

function Avatar({ user }: { user: User }) {
  return user.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="av-avatar"
      src={user.avatar}
      alt=""
      referrerPolicy="no-referrer"
    />
  ) : (
    <span className="av-avatar" aria-hidden="true">
      {user.name[0]}
    </span>
  );
}

export function Nav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { user, signOut } = useSession();

  const active = {
    inicio: pathname === "/",
    biblioteca: pathname.startsWith("/juegos"),
    salon: pathname === "/salon",
    acerca: pathname === "/acerca",
    auth: pathname === "/auth",
  };
  const cls = (on: boolean) => (on ? "active" : undefined);
  const close = () => setOpen(false);

  return (
    <>
      <nav className="av-nav">
        <Link href="/" className="logo">
          <div className="logo-mark"></div>
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>
        <div className="links">
          <Link href="/" className={cls(active.inicio)}>
            Inicio
          </Link>
          <Link href="/juegos" className={cls(active.biblioteca)}>
            Biblioteca
          </Link>
          <Link href="/salon" className={cls(active.salon)}>
            Salón de la Fama
          </Link>
          <Link href="/acerca" className={cls(active.acerca)}>
            Acerca de
          </Link>
        </div>
        <div className="spacer"></div>
        <div className="coin-counter">
          <span className="coin"></span>
          <span>CRÉDITOS · 03</span>
        </div>
        {user ? (
          <>
            <div className="coin-counter" style={{ marginLeft: 16 }}>
              <Avatar user={user} />
              <span>{user.name}</span>
            </div>
            <button className="btn ghost auth-btn" onClick={signOut}>
              Cerrar sesión
            </button>
          </>
        ) : (
          <Link href="/auth" className="btn auth-btn">
            Iniciar Sesión
          </Link>
        )}
        <button
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label="Menú"
        >
          ≡
        </button>
      </nav>

      <div
        className={"av-mobile-backdrop" + (open ? " open" : "")}
        onClick={close}
      ></div>
      <aside className={"av-mobile-panel" + (open ? " open" : "")}>
        <div
          className="pixel neon-cyan"
          style={{ fontSize: 11, marginBottom: 16 }}
        >
          MENÚ
        </div>
        <Link href="/" className={cls(active.inicio)} onClick={close}>
          Inicio
        </Link>
        <Link href="/juegos" className={cls(active.biblioteca)} onClick={close}>
          Biblioteca
        </Link>
        <Link href="/salon" className={cls(active.salon)} onClick={close}>
          Salón de la Fama
        </Link>
        <Link href="/acerca" className={cls(active.acerca)} onClick={close}>
          Acerca de
        </Link>
        {user ? (
          <>
            <div
              className="pixel"
              style={{
                fontSize: 11,
                padding: "14px 12px",
                color: "var(--cyan)",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Avatar user={user} />
              {user.name}
            </div>
            <button
              type="button"
              className="link"
              onClick={() => {
                signOut();
                close();
              }}
            >
              Cerrar sesión
            </button>
          </>
        ) : (
          <Link href="/auth" className={cls(active.auth)} onClick={close}>
            Iniciar Sesión
          </Link>
        )}
        <div style={{ flex: 1 }}></div>
        <div
          className="pixel"
          style={{
            fontSize: 9,
            color: "var(--ink-faint)",
            letterSpacing: "0.16em",
          }}
        >
          CRÉDITOS · 03
        </div>
      </aside>
    </>
  );
}
