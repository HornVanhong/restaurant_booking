import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listImages, uploadImage } from "@/lib/api/owner";
import type { OwnerImage } from "@/lib/api/types";

import { PhotoManager } from "./PhotoManager";
import { renderOwner, submitFormOf, type } from "./testKit";

vi.mock("@/lib/api/owner", () => ({
  listImages: vi.fn(),
  uploadImage: vi.fn(),
  updateImage: vi.fn(),
  reorderImages: vi.fn(),
  setCoverImage: vi.fn(),
  deleteImage: vi.fn(),
}));

const uploaded: OwnerImage = { id: "i1", url: "/api/v1/images/i1", altText: "Dining room", position: 0, cover: true };

function file(name: string, mime: string, bytes = 10): File {
  const f = new File(["x"], name, { type: mime });
  Object.defineProperty(f, "size", { value: bytes });
  return f;
}

const input = () => screen.getByLabelText("Photo file");
const choose = (f: File) => fireEvent.change(input(), { target: { files: [f] } });
const describePhoto = (text: string) => type(screen.getByLabelText("Description"), text);
const upload = () => submitFormOf(input());

describe("photo upload (TC-131)", () => {
  beforeEach(() => {
    vi.mocked(listImages).mockResolvedValue([]);
    vi.mocked(uploadImage).mockReset().mockResolvedValue(uploaded);
  });

  it("refuses bad files and a missing description without a request, then sends a valid one", async () => {
    renderOwner(<PhotoManager restaurantId="r1" />);
    await screen.findByText("No photos yet.");
    describePhoto("Dining room");

    choose(file("a.gif", "image/gif"));
    upload();
    expect(await screen.findByText("Choose a JPEG, PNG or WebP image.")).toBeInTheDocument();

    choose(file("big.jpg", "image/jpeg", 6 * 1024 * 1024));
    upload();
    expect(await screen.findByText("The photo is larger than 5 MB.")).toBeInTheDocument();

    const good = file("room.jpg", "image/jpeg");
    choose(good);
    describePhoto(" ");
    upload();
    expect(await screen.findByText("Describe the photo in 1 to 200 characters.")).toBeInTheDocument();
    expect(uploadImage).not.toHaveBeenCalled();

    describePhoto("Dining room");
    vi.mocked(listImages).mockResolvedValue([uploaded]);
    upload();
    await waitFor(() => expect(uploadImage).toHaveBeenCalledWith("r1", good, "Dining room"));
    expect(await screen.findByText("Photo added.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Dining room" })).toBeInTheDocument();
  });
});
