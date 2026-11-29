import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppStateProvider } from "../state/AppState";
import { KeysPage } from "./KeysPage";

const EXAMPLE_KEYS = {
  public_key_base64: "RXhhbXBsZVB1YmxpY0tleUV4YW1wbGVQdWJsaWNLZXk=",
  public_key_pem: "-----BEGIN PUBLIC KEY-----\nexample\n-----END PUBLIC KEY-----\n",
  private_key_pem: "-----BEGIN PRIVATE KEY-----\nexample\n-----END PRIVATE KEY-----\n",
  fingerprint: "AAAA BBBB CCCC DDDD",
};

let generateRequests = 0;

function fakeServer(url: string): Promise<Response> {
  const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
  if (url === "/api/keys/example") return json(EXAMPLE_KEYS);
  if (url === "/api/keys/generate") {
    generateRequests += 1;
    return json({ ...EXAMPLE_KEYS, is_private_key_encrypted: true });
  }
  return json({}, 404);
}

beforeEach(() => {
  generateRequests = 0;
  vi.stubGlobal("fetch", vi.fn(fakeServer));
});

function renderPage() {
  render(
    <MemoryRouter>
      <AppStateProvider>
        <KeysPage />
      </AppStateProvider>
    </MemoryRouter>,
  );
}
afterEach(() => vi.unstubAllGlobals());

describe("KeysPage example key pair", () => {
  it("shows both example keys with a warning and can hand the public key to the Hide page", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AppStateProvider>
          <KeysPage />
        </AppStateProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Show example keys" }));

    expect(await screen.findByText("Anyone can read messages hidden with this key")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Example public key" })).toHaveTextContent(EXAMPLE_KEYS.public_key_base64);
    expect(screen.getByRole("region", { name: "Example private key" })).toHaveTextContent("BEGIN PRIVATE KEY");
    expect(screen.getByRole("button", { name: "Download private key" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy public key" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Use for hiding messages" }));

    expect(screen.getByRole("button", { name: "In use for hiding" })).toBeDisabled();
    // The "Someone else's public key" card now lists it as the key in use, next to a Remove button.
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(screen.getAllByText(EXAMPLE_KEYS.fingerprint)).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Hide a message with it" })).toHaveAttribute("href", "/hide");
  });
});

describe("KeysPage key generation", () => {
  it("focuses the confirmation on a mismatch and drops the error once the passphrases match", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/^Passphrase/), "river stone");
    await user.type(screen.getByLabelText(/^Confirm passphrase/), "river ston");
    await user.click(screen.getByRole("button", { name: "Generate key pair" }));

    expect(screen.getByText("The passphrases don't match.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Confirm passphrase/)).toHaveFocus();
    expect(generateRequests).toBe(0);

    await user.type(screen.getByLabelText(/^Confirm passphrase/), "e");

    expect(screen.queryByText("The passphrases don't match.")).not.toBeInTheDocument();
  });

  it("asks before clearing a private key that was never downloaded", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Generate key pair" }));
    await screen.findByText("Key pair created");

    await user.click(screen.getByRole("button", { name: "Clear keys from screen" }));

    expect(screen.getByText("You haven't downloaded the private key")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Your public key" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear anyway" }));

    expect(screen.queryByRole("region", { name: "Your public key" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate key pair" })).toBeInTheDocument();
  });

  it("clears straight away once the private key has been downloaded", async () => {
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:test", revokeObjectURL: () => undefined }));
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Generate key pair" }));
    await screen.findByText("Key pair created");

    await user.click(screen.getByRole("button", { name: "Download private key" }));
    await user.click(screen.getByRole("button", { name: "Clear keys from screen" }));

    expect(screen.queryByText("You haven't downloaded the private key")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate key pair" })).toBeInTheDocument();
  });
});
