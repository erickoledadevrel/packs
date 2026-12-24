import * as sdk from "@superhuman/plugins-sdk";
import * as phones from "awesome-phonenumber";

export const pack = sdk.newPack();

const Formats = [
  "international",
  "national",
  "e164",
  "rfc3966",
  "significant",
];

const Types = [
  "fixed-line",
  "fixed-line-or-mobile",
  "mobile",
  "pager",
  "personal-number",
  "premium-rate",
  "shared-cost",
  "toll-free",
  "uan",
  "voip",
  "unknown",
];

const InputParameter = sdk.makeParameter({
  type: sdk.ParameterType.String,
  name: "input",
  description: "The input to check.",
});

const RegionParameter = sdk.makeParameter({
  type: sdk.ParameterType.String,
  name: "region",
  description: "The region of the phone number, if provided in a local format.",
  optional: true,
  autocomplete: phones.getSupportedRegionCodes(),
});

const PhoneFormatsSchema = sdk.makeObjectSchema({
  properties: {
    international: { type: sdk.ValueType.String },
    national: { type: sdk.ValueType.String },
    e164: { type: sdk.ValueType.String },
    rfc3966: { type: sdk.ValueType.String },
    significant: { type: sdk.ValueType.String },
  },
  displayProperty: "e164",
});

const PhoneSchema = sdk.makeObjectSchema({
  properties: {
    input: { 
      type: sdk.ValueType.String,
      description: "The original phone number."
    },
    formats: {
      ...PhoneFormatsSchema,
      description: "The phone number rewritten in various formats.",
    },
    type: {
      type: sdk.ValueType.String,
      description: `The type of the phone number. One of: ${Types.join(", ")}`,
    },
    regionCode: {
      type: sdk.ValueType.String,
      description: "The two-digit region code the phone number belongs to. For example, \"US\" or \"CA\".",
    },
    countryCode: {
      type: sdk.ValueType.Number,
      description: "The numerical country code of the phone number.",
    },
    canBeInternationallyDialled: {
      type: sdk.ValueType.Boolean,
      description: "If the phone number can be dialed internationally.",
    },
  },
  displayProperty: "input",
});

pack.addFormula({
  name: "IsPhoneNumber",
  description: "Determine if the input is a valid phone number.",
  parameters: [InputParameter, RegionParameter],
  resultType: sdk.ValueType.Boolean,
  examples: [
    { params: ["+19164451254"], result: true },
    { params: ["+1 (916) 445-1254"], result: true },
    { params: ["916-445-1254", "US"], result: true },
    { params: ["9164451254", "US"], result: true },
    { params: ["9164451254"], result: false },
    { params: ["Chair"], result: false },
  ],
  execute: async function ([input, region], context) {
    return phones.parsePhoneNumber(input, {regionCode: region}).valid;
  },
});

pack.addFormula({
  name: "FormatPhoneNumber",
  description: "Returns the phone number in a standard format. Returns an error if the input is not a valid phone number.",
  parameters: [
    InputParameter,
    RegionParameter,
    sdk.makeParameter({
      type: sdk.ParameterType.String,
      name: "format",
      description: "The format to return the phone number in. Default value: e164",
      optional: true,
      autocomplete: async function (context) {
        let example = phones.getExample("US");
        return Formats.map(format => {
          return { display: `${format} - ${example.number[format]}`, value: format };
        })
      },
    }),
  ],
  resultType: sdk.ValueType.String,
  examples: [
    { params: ["+19164451254"], result: "+19164451254" },
    { params: ["(916) 445-1254", "US"], result: "+19164451254" },
    { params: ["+19164451254", null, "e164"], result: "+19164451254" },
    { params: ["+19164451254", null, "international"], result: "+1 916-445-1254" },
    { params: ["+19164451254", null, "national"], result: "(916) 445-1254" },
    { params: ["+19164451254", null, "rfc3966"], result: "tel:+1-916-445-1254" },
    { params: ["+19164451254", null, "significant"], result: "9164451254" },
  ],
  execute: async function ([input, region, format], context) {
    return formatNumber(input, region, format);
  },
});

pack.addFormula({
  name: "PhoneNumberInfo",
  description: "Returns various information about the phone number, including the type, country code, region code, etc. Returns an error if the input is not a valid phone number.",
  parameters: [InputParameter, RegionParameter],
  resultType: sdk.ValueType.Object,
  schema: PhoneSchema,
  examples: [
    {
      params: ["+19164451254"],
      result: {
        CanBeInternationallyDialled: true,
        Formats: {
          E164: "+19164451254",
          International: "+1 916-445-1254",
          National: "(916) 445-1254",
          Rfc3966: "tel:+1-916-445-1254",
          Significant: "9164451254",
        },
        Input: "+19164451254",
        RegionCode: "US",
        CountryCode: 1,
        Type: "fixed-line-or-mobile",
      },
    },
  ],
  execute: async function ([input, region], context) {
    let parsed = phones.parsePhoneNumber(input, {regionCode: region});
    if (!parsed.valid) {
      throw new sdk.UserVisibleError(`Invalid phone number: ${input}`);
    }
    return {
      input: parsed.number.input,
      formats: {
        international: parsed.number.international,
        national: parsed.number.national,
        e164: parsed.number.e164,
        rfc3966: parsed.number.rfc3966,
        significant: parsed.number.significant,
      },
      type: parsed.type,
      regionCode: parsed.regionCode,
      countryCode: parsed.countryCode,
      canBeInternationallyDialled: parsed.canBeInternationallyDialled,
    };
  },
});

pack.addFormula({
  name: "FormatPhoneNumberUS",
  description: "Returns the United States (US) phone number in a standard format. Returns an error if the input is not a valid US phone number.",
  parameters: [
    InputParameter,
  ],
  resultType: sdk.ValueType.String,
  examples: [
    { params: ["(916) 445-1254"], result: "(916) 445-1254" },
    { params: ["9164451254"], result: "(916) 445-1254" },
    { params: ["+19164451254"], result: "(916) 445-1254" },
  ],
  execute: async function ([input], context) {
    return formatNumber(input, "US", "national");
  },
});

pack.addFormula({
  name: "FormatPhoneNumberCA",
  description: "Returns the Canadian (CA) phone number in a standard format. Returns an error if the input is not a valid CA phone number.",
  parameters: [
    InputParameter,
  ],
  resultType: sdk.ValueType.String,
  examples: [
    { params: ["(613) 941-6900"], result: "(613) 941-6900" },
    { params: ["6139416900"], result: "(613) 941-6900" },
    { params: ["+16139416900"], result: "(613) 941-6900" },
  ],
  execute: async function ([input], context) {
    return formatNumber(input, "CA", "national");
  },
});

pack.addFormula({
  name: "FormatPhoneNumberIntl",
  description: "Returns the international phone number in a standard format. It must include a plus and the country code. Returns an error if the input is not a valid phone number.",
  parameters: [
    InputParameter,
  ],
  resultType: sdk.ValueType.String,
  examples: [
    { params: ["+1 916-445-1254"], result: "+1 916-445-1254" },
    { params: ["+1 9164451254"], result: "+1 916-445-1254" },
    { params: ["+48 225-239-000"], result: "+48 22 523 90 00" },
  ],
  execute: async function ([input], context) {
    return formatNumber(input, undefined, "international");
  },
});

pack.addFormula({
  name: "FormatPhoneNumberLocal",
  description: "Returns an international phone number in the local format for that region. It must include a plus and the country code. Returns an error if the input is not a valid phone number.",
  parameters: [
    InputParameter,
  ],
  resultType: sdk.ValueType.String,
  examples: [
    { params: ["+1 916-445-1254"], result: "(916) 445-1254" },
    { params: ["+48 225-239-000"], result: "22 523 90 00" },
  ],
  execute: async function ([input], context) {
    return formatNumber(input, undefined, "national");
  },
});

pack.addColumnFormat({
  name: "US Phone Number",
  formulaName: "FormatPhoneNumberUS",
  instructions: "Paste in a United States (US) phone number and it will be formatted.",
});

pack.addColumnFormat({
  name: "CA Phone Number",
  formulaName: "FormatPhoneNumberCA",
  instructions: "Paste in a Canadian (CA) phone number and it will be formatted.",
});

pack.addColumnFormat({
  name: "International Phone Number",
  formulaName: "FormatPhoneNumberIntl",
  instructions: "Paste in an international phone number (include plus and country code) and it will be formatted.",
});

pack.addColumnFormat({
  name: "Local Phone Number",
  formulaName: "FormatPhoneNumberLocal",
  instructions: "Paste in an international phone number (include plus and country code) and it will be formatted in the local format for that region.",
});

function formatNumber(input: string, region: string, format: string) {
  let parsed = phones.parsePhoneNumber(input, {regionCode: region});
  if (!parsed.valid) {
    throw new sdk.UserVisibleError("Invalid phone number");
  }
  if (format && !Formats.includes(format)) {
    throw new sdk.UserVisibleError("Invalid format");
  }
  return parsed.number[format || "e164"];
}