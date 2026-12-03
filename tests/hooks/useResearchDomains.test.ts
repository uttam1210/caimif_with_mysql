jest.mock("@/lib/api/researchDomain.api", () => ({
  fetchResearchDomains: jest.fn(),
  fetchResearchDomainFields: jest.fn(),
  createResearchDomain: jest.fn(),
  updateResearchDomain: jest.fn(),
  deleteResearchDomain: jest.fn(),
  createResearchDomainField: jest.fn(),
  updateResearchDomainField: jest.fn(),
  deleteResearchDomainField: jest.fn(),
}));

import { act, renderHook, waitFor } from "@testing-library/react";
import { useResearchDomains } from "@/hooks/useResearchDomains";
import {
  createResearchDomain,
  deleteResearchDomain,
  fetchResearchDomainFields,
  fetchResearchDomains,
} from "@/lib/api/researchDomain.api";

const mockFetchDomains = fetchResearchDomains as jest.Mock;
const mockFetchFields = fetchResearchDomainFields as jest.Mock;
const mockCreateDomain = createResearchDomain as jest.Mock;
const mockDeleteDomain = deleteResearchDomain as jest.Mock;

describe("useResearchDomains custom hook", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("loads persisted domains and schema fields and handles domain create/delete", async () => {
    const domainA = {
      id: "dom-1",
      title: "Smart Robotics",
      shortDescription: "Autonomous systems",
      description: "Detailed research lab overview",
      imageKey: "research-domains/a.png",
      imageUrl: "https://cdn.example.com/a.png",
      customFields: {},
    };

    mockFetchDomains.mockResolvedValueOnce([domainA]);
    mockFetchFields.mockResolvedValueOnce([
      { id: "f1", name: "title", label: "Title", type: "text", required: true, placeholder: "" },
    ]);

    const { result } = renderHook(() => useResearchDomains("SecurityAdmin"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.domains).toEqual([domainA]);
    expect(result.current.fields).toHaveLength(1);

    const domainB = { ...domainA, id: "dom-2", title: "Bio-Sensors" };
    mockCreateDomain.mockResolvedValueOnce(domainB);

    await act(async () => {
      await result.current.createDomain(new FormData());
    });
    expect(result.current.domains.map((d) => d.id)).toEqual(["dom-2", "dom-1"]);

    mockDeleteDomain.mockResolvedValueOnce(undefined);
    await act(async () => {
      await result.current.deleteDomain("dom-1");
    });
    expect(result.current.domains.map((d) => d.id)).toEqual(["dom-2"]);
  });
});
