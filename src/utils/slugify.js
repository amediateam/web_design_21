// TODO: inferred from build — only fashion and jewelry detail URLs confirmed.
export const slugify=value=>value.toLowerCase().replace(/\s*&\s*/g,'-').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
