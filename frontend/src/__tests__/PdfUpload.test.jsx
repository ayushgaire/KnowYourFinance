import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import UploadStatement from "../components/UploadStatement";

const uploadStatements = vi.fn();
const pdfToCsvFile = vi.fn();
vi.mock("../api", () => ({
  uploadStatements: (...args) => uploadStatements(...args),
  listTransactions: vi.fn(async () => [{ id: 1 }]),
  deleteTransaction: vi.fn(),
  MAX_UPLOAD_FILES: 12,
  ACCEPTED_EXTENSIONS: [".csv", ".pdf"],
}));
vi.mock("../utils/pdfStatement", () => ({ pdfToCsvFile: (...args) => pdfToCsvFile(...args) }));

beforeEach(() => { window.localStorage.clear(); uploadStatements.mockReset(); pdfToCsvFile.mockReset(); });
afterEach(() => cleanup());

function choose(container, files) {
  fireEvent.change(container.querySelector('input[type="file"]'), { target: { files } });
}

describe("uploading a PDF statement", () => {
  it("sends the converted CSV, not the PDF", async () => {
    pdfToCsvFile.mockResolvedValue(new File(["Date,Description,Amount\n"], "wells.csv", { type: "text/csv" }));
    uploadStatements.mockResolvedValue({ files: [] });
    const { container } = render(<UploadStatement onImported={() => {}} />);
    choose(container, [new File(["%PDF"], "wells.pdf", { type: "application/pdf" })]);
    await waitFor(() => expect(uploadStatements).toHaveBeenCalled());
    expect(uploadStatements.mock.calls[0][0].map((f) => f.name)).toEqual(["wells.csv"]);
  });

  it("explains why a PDF could not be read and does not upload", async () => {
    pdfToCsvFile.mockRejectedValue(new Error("No transactions were found in this PDF."));
    const { container } = render(<UploadStatement onImported={() => {}} />);
    choose(container, [new File(["%PDF"], "wells.pdf", { type: "application/pdf" })]);
    expect(await screen.findByText(/wells\.pdf: No transactions were found/)).toBeTruthy();
    expect(uploadStatements).not.toHaveBeenCalled();
  });
});
