import type { ReactNode } from "react";
import classNames from "classnames";

import "./Card.scss";

interface CardProps {
  children?: ReactNode;
  className?: string;
  // Optional header: a title on the left, anything (badges, counters) on the right
  title?: ReactNode;
  aside?: ReactNode;
  // "inset": a card inside a card, darker and without its own border
  variant?: "default" | "inset";
}

// Basic container: the caller decides what goes inside and can add extra CSS classes
export function Card({ children, className, title, aside, variant = "default" }: CardProps) {
  return (
    <section className={classNames("card", `card--${variant}`, className)}>
      {(title || aside) && (
        <header className="card__header">
          {title && <h2 className="card__title">{title}</h2>}
          {aside && <div className="card__aside">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
