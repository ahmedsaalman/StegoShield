import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppStateProvider } from "../state/AppState";
import { DetectPage } from "./DetectPage";

const CAPACITY = { width: 640, height: 480, channels: 3, is_lossy_source: false, max_message_bytes: { password: 1500, public_key: 1484 } };

let isImageUnreadable = false;

function fakeServer(url: string): Promise<Response> {
  const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
  if (url === "/api/capacity") {
    return isImageUnreadable
      ? json({ error: { code: "invalid_image", message: "The file isn't an image we can read." } }, 400)
      : json(CAPACITY);
  }
  return json({}, 404);
}

function renderPage() {
  render(
    <MemoryRouter>
      <AppStateProvider>
        <DetectPage />
      </AppStateProvider>
    </MemoryRouter>,
  );
}

async function chooseImage() {
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText(/Drop an image here/), new File(["png"], "photo.png", { type: "image/png" }));
}

beforeEach(() => {
  isImageUnreadable = false;
  vi.stubGlobal("fetch", vi.fn(fakeServer));
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:test", revokeObjectURL: () => undefined }));
});

afterEach(() => vi.unstubAllGlobals());

describe("DetectPage", () => {
  it("shows the image size once it has been read", async () => {
    renderPage();

    await chooseImage();

    expect(await screen.findByText("640 × 480 px")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Scan image" })).toBeEnabled();
  });

  it("reports an unreadable image straight away instead of after scanning", async () => {
    isImageUnreadable = true;
    renderPage();

    await chooseImage();

    expect(await screen.findByText("Unreadable image")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Scan image" })).toBeDisabled();
  });
});
