// Guarda os arquivos no Vercel Blob privado: só o servidor consegue ler.
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';

const ler = async caminho => {
  const r = await get(caminho, { access: 'private', useCache: false });
  return r?.statusCode === 200 ? r : null;
};

export const armazem = {
  async ler(caminho) {
    const r = await ler(caminho);
    return r && { texto: await new Response(r.stream).text(), etag: r.blob.etag };
  },
  async lerArquivo(caminho) {
    return (await ler(caminho))?.stream ?? null;
  },
  async gravarSempre(caminho, corpo, contentType) {
    await put(caminho, corpo, { access: 'private', contentType, allowOverwrite: true });
  },
  // Devolve false quando o arquivo mudou (ou já existe) desde a leitura.
  async gravarSeIgual(caminho, corpo, etag) {
    const opcoes = etag ? { ifMatch: etag } : { allowOverwrite: false };
    try {
      await put(caminho, corpo, { access: 'private', contentType: 'application/json', ...opcoes });
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) return false;
      if (!etag && await ler(caminho)) return false;
      throw e;
    }
  },
};
