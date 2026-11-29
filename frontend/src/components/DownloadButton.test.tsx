import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DownloadButton } from "./DownloadButton";

beforeEach(() => {
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:test", revokeObjectURL: () => undefined }));
});

afterEach(() => vi.unstubAllGlobals());

describe("DownloadButton", () => {
  it("confirms the download and reports it", async () => {
    const user = userEvent.setup();
    const onDownload = vi.fn();
    render(<DownloadButton contents="key" filename="private.pem" label="Download private key" onDownload={onDownload} />);

    await user.click(screen.getByRole("button", { name: "Download private key" }));

    expect(screen.getByRole("button", { name: "Download again" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Download started: private.pem");
    expect(onDownload).toHaveBeenCalledOnce();
  });

  it("says nothing before the first download", () => {
    render(<DownloadButton contents="key" filename="private.pem" label="Download private key" />);

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
