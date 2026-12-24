/**
 * On a slow connection the first row of posters used to download alongside
 * the main picture above it, so everything arrived late together. This lets
 * the posters wait until that picture is in, or for three seconds at most.
 * It runs before they are requested, and without it nothing is held back.
 */
const code = `(()=>{const r=document.documentElement,i=document.querySelector(".hero-art");if(!i||i.complete)return;r.dataset.wait="";const go=()=>{delete r.dataset.wait};i.addEventListener("load",go);i.addEventListener("error",go);setTimeout(go,3000)})()`;

export const MainPictureFirst = () => <script dangerouslySetInnerHTML={{ __html: code }} />;
