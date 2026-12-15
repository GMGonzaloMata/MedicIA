import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  StructuralHeartCard,
  UNAVAILABLE_TEXT,
  type HeartIndicator,
} from "@/app/(dashboard)/_studies/_components/analysis/structural-heart-card";

const THREE: HeartIndicator[] = [
  { id: "a", label: "Variable A", value: 0.617 },
  { id: "b", label: "Variable B", value: 0.0457, note: "Aclaración B" },
  { id: "c", label: "Variable C", value: 0.5, note: "Aclaración C" },
];

describe("tarjeta del corazón con flechas", () => {
  it.each([1, 2, 3])("dibuja una flecha decorativa por indicador (%i)", (count) => {
    const { container } = render(<StructuralHeartCard idPrefix="t" indicators={THREE.slice(0, count)} />);

    expect(screen.getAllByRole("listitem")).toHaveLength(count);
    // Las flechas están ocultas para tecnologías de apoyo; el corazón también.
    const arrows = [...container.querySelectorAll("li > svg")];
    expect(arrows).toHaveLength(count);
    for (const arrow of arrows) {
      expect(arrow.getAttribute("aria-hidden")).toBe("true");
      expect(arrow.querySelector("path[stroke-dasharray]")).not.toBeNull();
    }
  });

  it("escribe nombre y valor de cada variable y un medidor con su valor", () => {
    render(<StructuralHeartCard idPrefix="t" indicators={THREE} />);

    const items = screen.getAllByRole("listitem");

    expect(within(items[0]!).getByText("Variable A")).toBeTruthy();
    expect(within(items[0]!).getByText("61,7 %")).toBeTruthy();
    expect(screen.getByRole("meter", { name: "Variable B: 4,6 %" }).getAttribute("aria-valuenow")).toBe("4.6");
    expect(screen.getAllByRole("meter")).toHaveLength(3);
  });

  it("una variable sin resultado queda «No disponible», sin medidor ni nota ni un cero inventado", () => {
    render(
      <StructuralHeartCard
        idPrefix="t"
        indicators={[THREE[0]!, { id: "x", label: "Variable X", value: null, note: "Nota X" }]}
      />,
    );

    const missing = screen.getAllByRole("listitem")[1]!;

    expect(within(missing).getByText(UNAVAILABLE_TEXT)).toBeTruthy();
    expect(within(missing).queryByRole("meter")).toBeNull();
    expect(within(missing).queryByText("Nota X")).toBeNull();
    expect(missing.textContent).not.toMatch(/0[,.]0\s?%/);
  });

  it("muestra la aclaración junto a cada valor", () => {
    render(<StructuralHeartCard idPrefix="t" indicators={THREE} />);

    expect(screen.getByText("Aclaración B")).toBeTruthy();
    expect(screen.getByText("Aclaración C")).toBeTruthy();
  });

  it("todos usan el mismo estilo, sin color ni tamaño que dependa del valor", () => {
    const { container } = render(<StructuralHeartCard idPrefix="t" indicators={THREE} />);
    const cards = [...container.querySelectorAll("li > div")].map((card) => card.className);

    expect(new Set(cards).size).toBe(1);
    expect(container.innerHTML).not.toMatch(/bg-(red|green|yellow|orange)|text-(red|green)|#[0-9a-f]{3,6}/i);
  });

  it("toda animación se desactiva con «reducir movimiento»", () => {
    const { container } = render(<StructuralHeartCard idPrefix="t" indicators={THREE} />);

    for (const element of container.querySelectorAll('[class*="animate-"]')) {
      expect(element.getAttribute("class"), element.outerHTML.slice(0, 80)).toContain("motion-reduce:animate-none");
    }
  });

  it("muestra el texto explicativo", () => {
    render(
      <StructuralHeartCard idPrefix="t" indicators={THREE}>
        <p>Explicación</p>
      </StructuralHeartCard>,
    );

    expect(screen.getByText("Explicación")).toBeTruthy();
  });
});
