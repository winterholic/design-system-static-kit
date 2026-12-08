export function contentFormPatch(fields: {name: string; value: string; jsonString?: boolean}[], values: Record<string, string>): Record<string, string | null> {
  return Object.fromEntries(fields.flatMap(field => values[field.name] === field.value
    ? []
    : [[`c_${field.name}`, values[field.name] ? (field.jsonString ? JSON.stringify(values[field.name]) : values[field.name]) : null]]));
}
