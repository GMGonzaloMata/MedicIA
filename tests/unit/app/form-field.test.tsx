import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FormField } from "@/components/form/form-field";

describe("FormField con contraseña", () => {
  it("oculta la contraseña por defecto y el botón la muestra y la vuelve a ocultar", () => {
    render(<FormField id="password" name="password" label="Contraseña" type="password" />);
    const input = screen.getByLabelText("Contraseña", { exact: true }) as HTMLInputElement;
    expect(input.type).toBe("password");

    const toggle = screen.getByRole("button", { name: "Mostrar contraseña" });
    expect(toggle.getAttribute("type")).toBe("button");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");

    fireEvent.change(input, { target: { value: "Secreta123" } });
    fireEvent.click(toggle);
    expect(input.type).toBe("text");
    expect(input.value).toBe("Secreta123");
    expect(screen.getByRole("button", { name: "Ocultar contraseña" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
    expect(input.type).toBe("password");
  });

  it("no agrega el botón a los campos que no son de contraseña", () => {
    render(<FormField id="email" name="email" label="Correo electrónico" type="email" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
