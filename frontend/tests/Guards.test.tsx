import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth.value }));

import { RequireAdmin, RequireAuth } from "@/components/Guards";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>login page</div>} />
        <Route path="/app" element={<div>farmer home</div>} />
        <Route element={<RequireAuth />}><Route path="/secret" element={<div>secret</div>} /></Route>
        <Route element={<RequireAdmin />}><Route path="/admin" element={<div>admin home</div>} /></Route>
      </Routes>
    </MemoryRouter>);
}

describe("route guards", () => {
  it("redirects anonymous users to login", () => {
    auth.value = { session: null, profile: null, loading: false, isAdmin: false };
    renderAt("/secret");
    expect(screen.getByText("login page")).toBeInTheDocument();
  });
  it("lets signed-in users through", () => {
    auth.value = { session: {}, profile: { role: "farmer" }, loading: false, isAdmin: false };
    renderAt("/secret");
    expect(screen.getByText("secret")).toBeInTheDocument();
  });
  it("sends non-admins away from admin routes", () => {
    auth.value = { session: {}, profile: { role: "farmer" }, loading: false, isAdmin: false };
    renderAt("/admin");
    expect(screen.getByText("farmer home")).toBeInTheDocument();
  });
  it("allows admins", () => {
    auth.value = { session: {}, profile: { role: "admin" }, loading: false, isAdmin: true };
    renderAt("/admin");
    expect(screen.getByText("admin home")).toBeInTheDocument();
  });
});
