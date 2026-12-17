import React from 'react';
// TODO: inferred from build — native disclosure behavior, not original implementation.
export default function Faq(){return <section><h2>Common questions</h2>{[['What can I use?','Start with an existing product image.'],['Is this connected to production?','No. This is a local reconstruction preview.'],['Can I generate content?','Generation requires the original authorized backend contract.']].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>}
