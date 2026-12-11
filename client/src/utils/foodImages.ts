import bowlLeft from '../assets/bowl-left.jpg'
import dishAdaiAvial from '../assets/dish-adai-avial.jpg'
import dishAppamStew from '../assets/dish-appam-stew.jpg'
import dishAvocadoToast from '../assets/dish-avocado-toast.jpg'
import dishBhakriBharta from '../assets/dish-bhakri-bharta.jpg'
import dishBhindiChana from '../assets/dish-bhindi-chana.jpg'
import dishBisibeleBath from '../assets/dish-bisibele-bath.jpg'
import dishChaasMakhana from '../assets/dish-chaas-makhana.jpg'
import dishChole from '../assets/dish-chole.jpg'
import dishCornChaat from '../assets/dish-corn-chaat.jpg'
import dishCurdBowl from '../assets/dish-curd-bowl.jpg'
import dishCurdRice from '../assets/dish-curd-rice.jpg'
import dishDalChapati from '../assets/dish-dal-chapati.jpg'
import dishDhokla from '../assets/dish-dhokla.jpg'
import dishDosa from '../assets/dish-dosa.jpg'
import dishFruitBowl from '../assets/dish-fruit-bowl.jpg'
import dishGreekYogurt from '../assets/dish-greek-yogurt.jpg'
import dishIdli from '../assets/dish-idli.jpg'
import dishKhichdi from '../assets/dish-khichdi.jpg'
import dishKootu from '../assets/dish-kootu.jpg'
import dishKosambari from '../assets/dish-kosambari.jpg'
import dishLemonRice from '../assets/dish-lemon-rice.jpg'
import dishMasalaDosa from '../assets/dish-masala-dosa.jpg'
import dishMoongChilla from '../assets/dish-moong-chilla.jpg'
import dishPalakPaneer from '../assets/dish-palak-paneer.jpg'
import dishPesarattu from '../assets/dish-pesarattu.jpg'
import dishPhulkaChana from '../assets/dish-phulka-chana.jpg'
import dishPoha from '../assets/dish-poha.jpg'
import dishPongal from '../assets/dish-pongal.jpg'
import dishPoriPeanuts from '../assets/dish-pori-peanuts.jpg'
import dishPuliyogare from '../assets/dish-puliyogare.jpg'
import dishRagiDosa from '../assets/dish-ragi-dosa.jpg'
import dishRagiMalt from '../assets/dish-ragi-malt.jpg'
import dishRajmaChawal from '../assets/dish-rajma-chawal.jpg'
import dishRasamRice from '../assets/dish-rasam-rice.jpg'
import dishSalad from '../assets/dish-salad.jpg'
import dishSalmonAsparagus from '../assets/dish-salmon-asparagus.jpg'
import dishSambarRice from '../assets/dish-sambar-rice.jpg'
import dishSetDosa from '../assets/dish-set-dosa.jpg'
import dishSproutsChaat from '../assets/dish-sprouts-chaat.jpg'
import dishSundal from '../assets/dish-sundal.jpg'
import dishThepla from '../assets/dish-thepla.jpg'
import dishUpma from '../assets/dish-upma.jpg'
import dishUttapam from '../assets/dish-uttapam.jpg'
import dishVegPulao from '../assets/dish-veg-pulao.jpg'

const FOOD_IMAGE_BY_ID: Record<string, string> = {
  // Breakfast (10 Indian)
  'food-dosa-chutney': dishDosa,
  'food-idli-sambar': dishIdli,
  'food-ragi-dosa': dishRagiDosa,
  'food-moong-chilla': dishMoongChilla,
  'food-masala-dosa': dishMasalaDosa,
  'food-pongal-chutney': dishPongal,
  'food-upma-veg': dishUpma,
  'food-pesarattu': dishPesarattu,
  'food-appam-stew': dishAppamStew,
  'food-kanda-poha': dishPoha,
  // Lunch (10 Indian)
  'food-palak-paneer': dishPalakPaneer,
  'food-dal-chapati': dishDalChapati,
  'food-sambar-rice': dishSambarRice,
  'food-curd-rice': dishCurdRice,
  'food-bisibele-bath': dishBisibeleBath,
  'food-rajma-brown-rice': dishRajmaChawal,
  'food-chole-rice': dishChole,
  'food-lemon-rice': dishLemonRice,
  'food-veg-pulao': dishVegPulao,
  'food-puliyogare': dishPuliyogare,
  // Dinner (10 Indian)
  'food-millet-khichdi': dishKhichdi,
  'food-bhindi-chana': dishBhindiChana,
  'food-rasam-rice': dishRasamRice,
  'food-uttapam': dishUttapam,
  'food-kootu-millet': dishKootu,
  'food-roti-chana': dishPhulkaChana,
  'food-set-dosa': dishSetDosa,
  'food-bhakri-bharta': dishBhakriBharta,
  'food-methi-thepla': dishThepla,
  'food-adai-avial': dishAdaiAvial,
  // Snacks (10 Indian)
  'food-curd-bowl': dishCurdBowl,
  'food-seasonal-fruit-bowl': dishFruitBowl,
  'food-sundal': dishSundal,
  'food-buttermilk-makhana': dishChaasMakhana,
  'food-sprouts-chaat': dishSproutsChaat,
  'food-pori-peanuts': dishPoriPeanuts,
  'food-dhokla': dishDhokla,
  'food-corn-chaat': dishCornChaat,
  'food-ragi-malt': dishRagiMalt,
  'food-kosambari': dishKosambari,
  // Western / European / American
  'food-paneer-bowl': dishSalad,
  'food-lentil-quinoa': bowlLeft,
  'food-greek-yogurt': dishGreekYogurt,
  'food-grilled-salmon': dishSalmonAsparagus,
  'food-med-chickpea-bowl': dishChole,
  'food-avocado-toast': dishAvocadoToast,
  'food-oats-almonds': bowlLeft,
  'food-harvest-salad': dishSalad,
}

export function getFoodImage(foodId: string, name?: string): string {
  if (FOOD_IMAGE_BY_ID[foodId]) return FOOD_IMAGE_BY_ID[foodId]
  const lower = (name ?? '').toLowerCase()
  if (lower.includes('ragi dosa')) return dishRagiDosa
  if (lower.includes('masala dosa')) return dishMasalaDosa
  if (lower.includes('set dosa')) return dishSetDosa
  if (lower.includes('dosa')) return dishDosa
  if (lower.includes('idli')) return dishIdli
  if (lower.includes('pongal')) return dishPongal
  if (lower.includes('upma')) return dishUpma
  if (lower.includes('pesarattu')) return dishPesarattu
  if (lower.includes('appam')) return dishAppamStew
  if (lower.includes('poha')) return dishPoha
  if (lower.includes('bisi bele')) return dishBisibeleBath
  if (lower.includes('kootu')) return dishKootu
  if (lower.includes('khichdi')) return dishKhichdi
  if (lower.includes('chilla')) return dishMoongChilla
  if (lower.includes('palak paneer')) return dishPalakPaneer
  if (lower.includes('dal & chapati')) return dishDalChapati
  if (lower.includes('sambar rice')) return dishSambarRice
  if (lower.includes('curd rice')) return dishCurdRice
  if (lower.includes('rajma')) return dishRajmaChawal
  if (lower.includes('lemon rice')) return dishLemonRice
  if (lower.includes('pulao')) return dishVegPulao
  if (lower.includes('puliyogare')) return dishPuliyogare
  if (lower.includes('bhindi')) return dishBhindiChana
  if (lower.includes('rasam')) return dishRasamRice
  if (lower.includes('uttapam')) return dishUttapam
  if (lower.includes('curd bowl')) return dishCurdBowl
  if (lower.includes('fruit')) return dishFruitBowl
  if (lower.includes('salmon')) return dishSalmonAsparagus
  if (lower.includes('avocado') || lower.includes('toast')) return dishAvocadoToast
  return dishSalad
}
