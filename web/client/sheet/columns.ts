/** The fields of a template as the columns of a table, and which column of a file is which field. */
import type { TemplateTexts } from '../../../src/modules/catalog/index.ts';
import type { Schema } from '../../texts.ts';
import { inEnglish } from '../explain.ts';

export interface Column {
  /** Where the value goes in the request: `photos.0`, `agent.name`. */
  path: string;
  /** The same without positions, as translations use it. */
  key: string;
  schema: Schema;
  label: string;
  /** Without a value here the video cannot be made. */
  required: boolean;
  /** Set for the items of a list of texts or files: one cell may hold several. */
  list?: { path: string; index: number; size: number };
}

/** `covered` holds the paths a brand fills in. */
export function columnsOf(schema: Schema, texts: TemplateTexts | undefined, covered: ReadonlySet<string> = new Set()): Column[] {
  const walk = (parent: Schema, path: string, key: string, prefix: string, needed: boolean): Column[] =>
    Object.entries(parent.properties ?? {}).flatMap(([name, child]): Column[] => {
      const at = path ? `${path}.${name}` : name;
      const id = key ? `${key}.${name}` : name;
      const label = prefix + (texts?.fields[id]?.label ?? inEnglish(name));
      const required = needed && (parent.required?.includes(name) ?? false) && !covered.has(at);
      if (child.type === 'object') return walk(child, at, id, `${label}: `, required);
      if (child.type !== 'array') return [{ path: at, key: id, schema: child, label, required }];
      const size = child.maxItems ?? 1;
      return Array.from({ length: size }, (_, index) => index).flatMap((index): Column[] => {
        const least = index < (child.minItems ?? 0);
        const one = size > 1 ? `${label} ${index + 1}` : label;
        if (child.items!.type === 'object') return walk(child.items!, `${at}.${index}`, id, `${one}: `, required && least);
        return [{ path: `${at}.${index}`, key: id, schema: child.items!, label: one, required: required && least && index === 0, list: { path: at, index, size } }];
      });
    });
  return walk(schema, '', '', '', true);
}

export const normal = (text: string) =>
  text.replace(/\([^)]*\)/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** What people call these columns, in any of the languages of the site and already in the form of `normal`. */
const ALSO: Record<string, string> = {
  productName: 'product,name,item,title,produto,nome,titulo,producto,nombre,produit,nom,titre,produkt,artikel,prodotto,nome prodotto,articolo,商品,商品名,品名',
  price: 'price,sale price,current price,preco,valor,preco por,preco atual,preco promocional,precio,precio actual,prix,preis,prezzo,価格,販売価格',
  originalPrice: 'old price,original price,list price,regular price,was,preco de,preco antigo,preco original,preco cheio,preco normal,precio antes,precio original,ancien prix,prix barre,alter preis,originalpreis,uvp,prezzo originale,prezzo pieno,通常価格,定価',
  priceNote: 'note,price note,unit,installments,observacao,parcelas,parcelamento,unidade,nota,cuotas,unite,einheit,unita',
  headline: 'headline,highlight,promotion,destaque,chamada,promocao,destacado,promocion,accroche,aktion,promozione',
  benefits: 'benefit,benefits,feature,features,beneficio,beneficios,vantagem,vantagens,diferencial,diferenciais,ventaja,ventajas,avantage,avantages,vorteil,vorteile,vantaggio,vantaggi,特長',
  requirements: 'requirement,requirements,requisito,requisitos,exigencias,exigence,exigences,anforderung,anforderungen,requisiti,応募条件',
  photos: 'photo,photos,picture,pictures,image,images,image url,photo url,foto,fotos,imagem,imagens,url da imagem,url da foto,link da foto,imagen,imagenes,bild,bilder,immagine,immagini,写真,画像',
  photoUrl: 'photo,picture,image,foto,imagem,imagen,bild,immagine,写真',
  callToAction: 'call to action,cta,action,button,chamada para acao,acao,botao,llamada a la accion,accion,appel a l action,handlungsaufforderung,invito all azione',
  contact: 'contact,website,site,phone,whatsapp,contato,telefone,contacto,telefono,web,telephone,kontakt,telefon,contatto,telefono,連絡先',
  validUntil: 'valid until,expires,end date,valido ate,validade,ate,valido hasta,vence,valable jusqu au,gultig bis,valido fino al,有効期限',
  title: 'title,name,titulo,nome,evento,imovel,anuncio,event,property,nombre,inmueble,titre,titel,titolo,immobile,タイトル',
  date: 'date,start date,data,inicio,data inicial,fecha,datum,日付,開催日', endDate: 'end date,data final,fim,termino,fecha final,date de fin,enddatum,data fine,終了日',
  time: 'time,hour,horario,hora,heure,uhrzeit,ora,orario,時間', venue: 'venue,place,local,lugar,lieu,ort,luogo,会場', admission: 'admission,ticket,entry,entrada,ingresso,entree,eintritt,ingresso,入場料',
  neighborhood: 'neighborhood,neighbourhood,district,bairro,barrio,quartier,viertel,stadtteil,quartiere,地区', city: 'city,cidade,ciudad,ville,stadt,citta,都市',
  bedrooms: 'bedrooms,beds,quartos,dormitorios,dorms,habitaciones,chambres,schlafzimmer,camere,寝室', bathrooms: 'bathrooms,baths,banheiros,banos,salles de bain,badezimmer,bader,bagni,浴室',
  parkingSpots: 'parking,parking spots,garage,vagas,garagem,estacionamento,garaje,estacionamiento,stationnement,stellplatze,posti auto,駐車場', area: 'area,size,sqm,m2,metragem,superficie,surface,flache,wohnflache,面積',
  'agent.name': 'agent,agent name,broker,realtor,corretor,corretora,nome do corretor,agente,asesor,makler,agente immobiliare,担当者', 'agent.phone': 'phone,agent phone,telephone,telefone,celular,whatsapp,telefone do corretor,telefono,telefon,電話番号',
  role: 'role,job,job title,position,cargo,vaga,puesto,poste,stelle,position,posizione,職種', company: 'company,employer,empresa,entreprise,unternehmen,firma,azienda,会社', location: 'location,place,local,cidade,localizacao,ubicacion,lieu,standort,luogo,sede,勤務地',
  workModel: 'work model,model,modelo,modelo de trabalho,regime,modalidade,modalidad,arbeitsmodell,modalita', contract: 'contract,contract type,contrato,tipo de contrato,contrat,vertrag,contratto,雇用形態',
  'salary.min': 'salary,salary from,salario,salario minimo,remuneracao,sueldo,salaire,gehalt,stipendio,給与', 'salary.max': 'salary to,max salary,salario maximo,salaire maximum,gehalt bis,stipendio massimo', applyBy: 'apply by,deadline,prazo,inscricoes ate,fecha limite,date limite,bewerbungsfrist,scadenza,応募締切',
  author: 'author,profile,autor,autora,perfil,auteur,profil,autore,作者', logoUrl: 'logo,logo url,logotipo,logotype,ロゴ', primaryColor: 'color,colour,primary color,cor,cor principal,color principal,couleur,farbe,colore,色',
  musicUrl: 'music,song,audio,musica,musique,musik,音楽', locale: 'language,idioma,langue,sprache,lingua,言語', currency: 'currency,moeda,moneda,devise,wahrung,valuta,通貨',
};

/** For each column of the table, the column of the file that holds it. Each one of the file is used once. */
export function matchColumns(headers: string[], columns: Column[]): Map<string, number> {
  const found = new Map<string, number>();
  const taken = new Set<number>();
  const names = headers.map(normal);
  const pass = (accepts: (header: string, column: Column) => boolean) => {
    for (const column of columns) {
      if (found.has(column.path)) continue;
      const index = names.findIndex((header, i) => header !== '' && !taken.has(i) && accepts(header, column));
      if (index < 0) continue;
      found.set(column.path, index);
      taken.add(index);
    }
  };
  const namesOf = ({ key, label, list }: Column) => [normal(list ? label.replace(/ \d+$/, '') : label), normal(inEnglish(key.replaceAll('.', ' '))), ...(ALSO[key]?.split(',') ?? [])];
  /** "photo 2" is the second one, "photo" the first. */
  const numbered = (header: string, { list }: Column) => {
    const [, base, digits] = /^(.*?) ?(\d+)$/.exec(header) ?? [];
    if (!list || !base) return list && list.index > 0 ? undefined : header;
    return Number(digits) === list.index + 1 ? base : undefined;
  };
  pass((header, { label, path }) => header === normal(label) || header === normal(path.replaceAll('.', ' ')));
  pass((header, column) => { const base = numbered(header, column); return base !== undefined && namesOf(column).slice(0, 2).includes(base); });
  pass((header, column) => { const base = numbered(header, column); return base !== undefined && namesOf(column).includes(base); });
  pass((header, column) => { const base = numbered(header, column); return base !== undefined && namesOf(column).some((name) => name.length > 3 && base.startsWith(`${name} `)); });
  return found;
}
