jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("@/lib/api/auth.api", () => ({
  loginAdmin: jest.fn(),
  refreshAuthSession: jest.fn(),
}));

jest.mock("@/lib/api/authFetch", () => ({
  ensureCsrfToken: jest.fn(),
  getCsrfTokenFromCookie: jest.fn(),
}));

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRouter } from "next/navigation";
import AuthenticationForm from "@/components/admin/authenticationForm/AuthenticationForm";
import { loginAdmin, refreshAuthSession } from "@/lib/api/auth.api";
import {
  ensureCsrfToken,
  getCsrfTokenFromCookie,
} from "@/lib/api/authFetch";

const mockUseRouter = useRouter as jest.Mock;
const mockLoginAdmin = loginAdmin as jest.Mock;
const mockRefresh = refreshAuthSession as jest.Mock;
const mockEnsureCsrf = ensureCsrfToken as jest.Mock;
const mockGetCsrf = getCsrfTokenFromCookie as jest.Mock;

describe("AuthenticationForm admin login component", () => {
  const replaceFn = jest.fn();
  const pushFn = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseRouter.mockReturnValue({ replace: replaceFn, push: pushFn });
    mockGetCsrf.mockReturnValue(null);
    mockEnsureCsrf.mockResolvedValue("csrf-init");
    mockRefresh.mockResolvedValue(false);
  });

  it("allows selecting SubAdmin role, submits credentials, and navigates to dashboard", async () => {
    mockLoginAdmin.mockResolvedValueOnce({
      user: { id: "u1", adminRole: "SubAdmin" },
    });

    render(<AuthenticationForm />);

    await waitFor(() =>
      expect(screen.getByText("Admin Authentication")).toBeInTheDocument()
    );

    // Switch role dropdown to SubAdmin
    fireEvent.click(screen.getByRole("button", { name: /SecurityAdmin/i }));
    fireEvent.click(screen.getByRole("option", { name: "SubAdmin" }));

    fireEvent.change(screen.getByPlaceholderText("Email address"), {
      target: { value: "sub@caimif.edu" },
    });
    fireEvent.change(screen.getByPlaceholderText("Password"), {
      target: { value: "Secret#12345" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Authenticate" }));

    await waitFor(() =>
      expect(mockLoginAdmin).toHaveBeenCalledWith({
        role: "SubAdmin",
        email: "sub@caimif.edu",
        password: "Secret#12345",
      })
    );
    expect(replaceFn).toHaveBeenCalledWith("/admin/dashboard");
  });

  it("shows server error alert when authentication fails", async () => {
    mockLoginAdmin.mockRejectedValueOnce(new Error("Invalid email or password."));

    render(<AuthenticationForm />);
    await waitFor(() =>
      expect(screen.getByText("Admin Authentication")).toBeInTheDocument()
    );

    fireEvent.change(screen.getByPlaceholderText("Email address"), {
      target: { value: "wrong@caimif.edu" },
    });
    fireEvent.change(screen.getByPlaceholderText("Password"), {
      target: { value: "wrongpass" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Authenticate" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Invalid email or password.")
    );
  });
});
