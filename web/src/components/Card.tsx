import type { ReactNode } from "react";
import classNames from "classnames";

import "./Card.scss";

interface CardProps {
  children?: ReactNode;
  className?: string;
}

// Basic container: the caller decides what goes inside and can add extra CSS classes
export function Card({ children, className }: CardProps) {
  return <section className={classNames("card", className)}>{children}</section>;
}
