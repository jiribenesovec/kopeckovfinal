export type Skupina = 'dospely' | 'dite'
export type TypPodani = 'bolus' | 'perfuzor' | 'infuze' | 'nebulizace'

export interface Mnozstvi {
  hodnota: number
  jednotka: string
}

export interface Davka {
  text: string
  min: number | null
  max: number | null
  jednotka: string | null
}

export interface Predvolba {
  hodnota: number
  jednotka?: string
  popis: string
  max?: number
  hmotnost_od?: number
  hmotnost_do?: number
}

export interface VychoziPriprava {
  strikacka_ml: number
  pocet_ampuli: number
  redit: boolean
}

export interface DobaInfuze {
  od: number
  do: number
  vychozi: number
}

export interface Lek {
  id: string
  lek: string
  skupina: string
  baleni_ampule: string
  koncentrace_ampule: { hodnota: number; jednotka: string }
  typ_podani: TypPodani
  cesta_podani: string
  indikace: string
  davka_dospely: Davka
  davka_dite: Davka
  max_jednotliva_davka: string
  vychozi_strikacka_ml: number
  pocet_ampuli_do_strikacky: number
  nosny_roztok: string
  vysledna_koncentrace_ve_strikacce: string
  poznamka: string
  vypocet: {
    jednotka_mnozstvi: string
    koncentrace_ampule: number
    objem_ampule_ml: number
    mnozstvi_v_ampuli: number
    rozpusteni: { objem_ml: number; roztok: string } | null
    redeni: 'redit' | 'neredit' | 'volitelne'
    duvod_neredeni: string | null
    redidla: string[]
    redidlo_vyhradne: boolean
    varovani_redidlo: string | null
    vychozi: Record<Skupina, VychoziPriprava>
    max_dospely: Mnozstvi | null
    max_dite: Mnozstvi | null
    min_dite: Mnozstvi | null
    predvolby_dospely: Predvolba[] | null
    predvolby_dite: Predvolba[] | null
    infuze: (Record<Skupina, DobaInfuze> & { kapky_na_ml: number }) | null
    nebulizace: { objem_od: number; objem_do: number; kyslik: string } | null
  }
}

export interface Vzorec {
  oblast: string
  vzorec: string
  vysvetleni: string
}

export interface DataLeku {
  _popis: string
  _zdroj: string
  vzorce: Vzorec[]
  leky: Lek[]
}
