import { PatentStatus, Prisma } from "../../../../prisma/generated/prisma/client";
import {
  PATENT_MAX_YEAR,
  PATENT_MIN_YEAR,
} from "./patents.constants";

export type ImportablePatentAttribute = Exclude<
  keyof typeof Prisma.PatentScalarFieldEnum,
  "id" | "createdAt" | "updatedAt"
>;

export type PatentAttributeValueType = "string" | "int" | "enum";

export interface PatentAttributeMetadata {
  name: ImportablePatentAttribute;
  label: string;
  required: boolean;
  nullable: boolean;
  unique: boolean;
  type: PatentAttributeValueType;
  maxLength?: number;
  enumValues?: readonly string[];
  minValue?: number;
  maxValue?: number;
  aliases: readonly string[];
}

const SYSTEM_MANAGED_PATENT_FIELDS = new Set<string>([
  "id",
  "createdAt",
  "updatedAt",
]);

/**
 * Constraint metadata keyed by generated `Prisma.PatentScalarFieldEnum` entries
 * so the database schema remains the authoritative source of attribute definitions.
 */
const PATENT_ATTRIBUTE_CONSTRAINTS: Record<
  ImportablePatentAttribute,
  Omit<PatentAttributeMetadata, "name">
> = {
  title: {
    label: "Title",
    required: true,
    nullable: false,
    unique: false,
    type: "string",
    aliases: [
      "title",
      "patent title",
      "patent name",
      "name",
      "title of patent",
      "title of invention",
    ],
  },
  year: {
    label: "Year",
    required: false,
    nullable: true,
    unique: false,
    type: "int",
    minValue: PATENT_MIN_YEAR,
    maxValue: PATENT_MAX_YEAR,
    aliases: ["year", "publication year", "grant year", "filing year"],
  },
  domain: {
    label: "Domain",
    required: false,
    nullable: true,
    unique: false,
    type: "string",
    maxLength: 191,
    aliases: ["domain", "research domain", "field", "area", "research area"],
  },
  status: {
    label: "Status",
    required: false,
    nullable: true,
    unique: false,
    type: "enum",
    enumValues: Object.values(PatentStatus),
    aliases: ["status", "patent status", "state"],
  },
  nameOfInventors: {
    label: "Name of Inventors",
    required: false,
    nullable: true,
    unique: false,
    type: "string",
    aliases: [
      "nameofinventors",
      "name_of_inventors",
      "name of inventors",
      "inventors",
      "inventor",
      "authors",
    ],
  },
  patentAgency: {
    label: "Patent Agency",
    required: false,
    nullable: true,
    unique: false,
    type: "string",
    maxLength: 191,
    aliases: [
      "patentagency",
      "patent_agency",
      "patent agency",
      "agency",
      "patent office",
      "authority",
    ],
  },
  country: {
    label: "Country",
    required: false,
    nullable: true,
    unique: false,
    type: "string",
    maxLength: 191,
    aliases: ["country", "jurisdiction", "nation"],
  },
  grantNumber: {
    label: "Grant Number",
    required: false,
    nullable: true,
    unique: true,
    type: "string",
    maxLength: 191,
    aliases: [
      "grantnumber",
      "grant_number",
      "grant number",
      "grant no",
      "patent number",
      "patent no",
      "application number",
    ],
  },
};

/**
 * Builds the authoritative list of importable `Patent` attributes directly from
 * Prisma's generated `PatentScalarFieldEnum` & `PatentStatus`.
 */
export function getImportablePatentAttributes(): PatentAttributeMetadata[] {
  const prismaScalarNames = Object.values(Prisma.PatentScalarFieldEnum).filter(
    (fieldName): fieldName is ImportablePatentAttribute =>
      !SYSTEM_MANAGED_PATENT_FIELDS.has(fieldName)
  );

  return prismaScalarNames.map((name) => ({
    name,
    ...PATENT_ATTRIBUTE_CONSTRAINTS[name],
  }));
}

export function getImportablePatentAttributeMap(): Map<
  ImportablePatentAttribute,
  PatentAttributeMetadata
> {
  return new Map(
    getImportablePatentAttributes().map((attr) => [attr.name, attr])
  );
}
