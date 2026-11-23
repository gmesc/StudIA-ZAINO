// Campi che il relativo componente impagina su più righe.
export const campiMultilinea: Readonly<Record<string, readonly string[]>> = Object.freeze({
 sticky: ['label'],
 textarea: ['placeholder'],
 hero: ['headline','subline'],
 'hero-minimal': ['headline','subline'],
 'cta-block': ['headline','subline'],
 'feature-grid': ['headline'],
 'feature-split': ['headline'],
 'feature-list': ['headline'],
 'testimonial-block': ['headline'],
 'pricing-block': ['headline'],
 faq: ['headline'],
 newsletter: ['headline','subline'],
 'team-grid': ['headline'],
 'about-block': ['heading'],
 'blog-post-header': ['title'],
 'article-body': ['quoteText'],
 changelog: ['headline'],
 'contact-form-block': ['heading'],
 'section-header': ['heading','subline'],
 'ai-prompt-suggestions': ['prompts'],
 'product-detail': ['title'],
 'landing-page': ['headline'],
 'inbox-screen': ['subject'],
 'mobile-detail': ['title'],
 'mobile-onboarding': ['title','subtitle'],
});

export function testoMultilinea(componente: string): readonly string[] {
 return Object.hasOwn(campiMultilinea,componente)?campiMultilinea[componente]:[];
}

export function interlineaValida(valore: unknown): valore is number {
 return typeof valore==='number'&&Number.isFinite(valore)&&valore>=1&&valore<=2;
}

export function passoInterlinea(valore: unknown,dimensione: number,passoStorico: number): number {
 return interlineaValida(valore)?valore*dimensione:passoStorico;
}

// Riusa l’impaginazione originale di ogni componente e conta anche le righe vuote.
export function aCapo(valore: string,massimo: number,impagina: (riga: string,restanti: number)=>string[]): string[] {
 if(!/[\r\n]/.test(valore))return impagina(valore,massimo);
 const righe: string[]=[];
 for(const paragrafo of valore.split(/\r\n?|\n/)){
  if(righe.length>=massimo)break;
  const nuove=impagina(paragrafo,massimo-righe.length);
  righe.push(...(nuove.length?nuove:['']));
 }
 return righe;
}
