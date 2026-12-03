/** @jest-environment node */

jest.mock("next/server", () => ({
  connection: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/server/modules/researchDomain/researchDomain.service", () => ({
  researchDomainService: {
    listDomains: jest.fn(),
  },
}));

import {
  getHomeResearchDomains,
  MAX_HOME_RESEARCH_DOMAINS,
} from "@/components/home/researchDomain/researchDomain.data";
import { researchDomainService } from "@/server/modules/researchDomain/researchDomain.service";

const mockListDomains = researchDomainService.listDomains as jest.Mock;

describe("Home getHomeResearchDomains data helper", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("caps Home page Core Research Domain cards at 8 items", async () => {
    expect(MAX_HOME_RESEARCH_DOMAINS).toBe(8);

    const twelveDomains = Array.from({ length: 12 }, (_, idx) => ({
      id: `dom-${idx + 1}`,
      title: `Domain ${idx + 1}`,
      shortDescription: `Summary ${idx + 1}`,
      description: `Full description ${idx + 1}`,
      imageUrl: `https://cdn.example.com/dom-${idx + 1}.jpg`,
      customFields: {},
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    }));

    mockListDomains.mockResolvedValueOnce(twelveDomains);

    const result = await getHomeResearchDomains();
    expect(result.loadFailed).toBe(false);
    expect(result.items).toHaveLength(8);
    expect(result.items[0].id).toBe("dom-1");
    expect(result.items[0].description).toBe("Full description 1");
    expect(result.items[7].id).toBe("dom-8");
  });
});
