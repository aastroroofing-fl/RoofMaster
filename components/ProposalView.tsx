import React, { useState, useMemo, useEffect } from 'react';
import { MaterialItem, ReportData, FacetType, EdgeType, FeatureType, RoofConditionEntry } from '../types';
import { FileText, Printer, RefreshCw, Edit3 } from 'lucide-react';
import { calculatePolygonAreaPixels, getPitchMultiplier, formatNumber, getEdgeColor, getFacetColor, getFeatureColor, calculatePathLength, calculateDistance } from '../utils';
import { loadProposalDefaults, ProposalDefaults } from '../pricingConfig';

interface ProposalViewProps {
  data: ReportData;
  flatMaterials: MaterialItem[];
  shingleMaterials: MaterialItem[];
  tileMaterials: MaterialItem[];
  metalMaterials: MaterialItem[];
  flatIncidentals: MaterialItem[];
  shingleIncidentals: MaterialItem[];
  tileIncidentals: MaterialItem[];
  metalIncidentals: MaterialItem[];
  flatSubs: MaterialItem[];
  shingleSubs: MaterialItem[];
  tileSubs: MaterialItem[];
  metalSubs: MaterialItem[];
  materialMarkup: number;
  incidentalMarkup: number;
  conditionEntries?: RoofConditionEntry[];
}

type ScopeType = 'flat' | 'sloped' | 'both';
type SlopedType = 'shingle' | 'tile' | 'metal';

// --- Aastro Roofing Logo Component ---
const AASTRO_LOGO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD//gAfQ29tcHJlc3NlZCBieSBqcGVnLXJlY29tcHJlc3P/2wCEAA8PDw8QDxETExEYGhcaGCQhHh4hJDYmKSYpJjZSMzwzMzwzUkhXR0JHV0iCZlpaZoKWfnd+lrWiorXk2eT///8BDw8PDxAPERMTERgaFxoYJCEeHiEkNiYpJikmNlIzPDMzPDNSSFdHQkdXSIJmWlpmgpZ+d36WtaKiteTZ5P/////CABEIAn4CfgMBIgACEQEDEQH/xAAzAAEAAgMBAQAAAAAAAAAAAAAABQYDBAcCAQEBAAMBAQEAAAAAAAAAAAAAAAECAwQFBv/aAAwDAQACEAMQAAAA6IAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADWhYynaU7OjZLO4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD59g5c+1Doxt955D1vHT2KWAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcy6LyDSnwa0dE53O1npYw1AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAptJkI/oyCYevI6/s1O2c+oRIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACIl6HaKmN8gAJPqnGOqZ3lBlcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADxyG9891oGlAAFwp+zE9fePfPqAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANU51DffnTiAPZ4AB0qe5z0bDUKyAAAAAAAK1XSyqMp03lhza8YIAAAAAAAAAAAAAAAAAAAAAUm68lvXSG2YGe46N1zvyB686UA99f470ClrQMdBjPlermlz+vYc9XU6OiyPKr5t58zofOeK2fXrrH0bhYOX7N8ek0O0UGcwx9K+ZKPYtvN2FNU6elQ9Z92w6Preed6cln066w9O32Hl+e+PT2DP0eQCAAAAAAAAAAAAAAAILmlnrG+YWqM50iZ0s3Prz+vXuibZhaEvEfTs7R3ubZCTcDXejjk9++UXonO9eHzPwExTpmadcKfOX3oPPb7NKEtf2Nd6t3SrX468MfUu+la6pv5NVGHrN/Wn7Y7FSslbmq70jpM5c2Gfba7XSbt0+IGnIAAAAAAAAAAAAAAw5qtMUXEdGQA2DXbA12x8MAALvceSdax0+4M+HO+pEQcbh68rFbern1/JiHl0XDnXVIrfy+fetjV5/Xstp5jsacfTqVb6hpyV4c/sdWqdrqnR41VHP7N7m42S6/n6bW7JW+b2XSebdJvhzYZd1gu1Ju3R4wa8QAAAAAAAAAAAAADmV+5PpT4NaAbfXKTd8dApZo7w4x8mYbpxAdT5Za6WvsFOwnN10Qcvv3+hdF51rw+ZeIl8+q5aOtTdeC46db6enl778x9K46W7qbedWRj6PVapZqz0eNVRz+z0vb1Nvr+dptbslb5vbdJ5t0a+HORl3WC7U649PihpxgAAAAAAAAAAAAD4U6k7ul0ZBMCQOiShzbAAVrnnZOQ60wjSjNhHZYbzM8vTy5JR3H9FKxMvq2y0pfQlSzc86tWdeCnzcVhx9I9z6JeNtuDo8fmST1Of2pXZg5+/LVmwz6+h7cfIdfz0FRuq07LvrcpHeMfRMtnmm9OHX4ITQAaRuqz7tFjV4WFW8pPoAT6BE8gRPIH3CbQnomUP7JVFCVRWQkdfWFdWNeK4syFak96RgFbAAK9YfkxU0tntEEncJhnIz5EymKP+xMoi/CJdBeibQgmsMWTM+oQibQgm0IJtCCbQgm0F9JxBiaxYN6LfPogAABVbV8mOMLrTd8/AmAAAAAAAAAAAAJLq1UteOgUsAABzCG6Fz3fKVlJeDicUB0aEIuVmqOZYzptcNDelKkeXRayY0pWzHrWeOl5gOv1us12I6TUpjDJS9LPUfOwVoCYM95iYy9/PuGgRIAAADS3RyuL7NTNaUx9+aUAAAAAAAAAAevM/E9A2Tn1AAAA88g7DRb1ks1O0r16jzr1onQ6T4mCx1qF0ToVUSRZa7XfZdK7oR8rnHRuI6ZTMEFDs3N8cQdEpiVLFzTe15jDYLDZ621tkyuAAAAAAABE886zjvXja01bWgTAE/a+a2Klrd73s+d4nHNIRWfeGj5kBqNsajbGhn2CQgAAAA1NsQacWiDTgg04INOCDTgg04IDFuUC1fkea0AAPd1iYDoO79x0CsgAAAAAAAAAK9YUxx/X6/zzWkGL1A2b9zhWez/edX/LTMKyAAAAAAAAAAAAAAIgk6ZARutPXk0oAPp8k5y7Z3jpQyuAAAAAAAAAAAAA+fRU6P2TT0ryNKxWuYDNhHRLHxidzv0tr7GVwAAAAAAAAAAAGOP55atgqHltQJgA+2iJg+gyuXK4UsAAAAAAAAAAAAAAAB8qNvTHGfPWeb7UjhaoHu60dE9m9cs6JjffFbAAAAAAAACClMUSD09cwvUABuzd7paOljLQIAAAAAAAAAAAAAAAAAAPHsUeodnhdKcxbeprQB68i5XTjPT8rzIzuAAAAAABQqrJxfRkEwALDExF9l9rK4UsAAAAAAAAAAAAAAAAAAAAABh5P1TketPI0oBu9apl0x0ClgAAAAAAKfR+vci2z+C9QL7a4Waw1CsgAAAAAAAAAAAAAAAAAAAAAAU6kSEf0ZBMPXmeib9uHPqAAAAAAAA5f1Cr3rz8bZgWq/ch67jp9FLAAAAAAAAAAAAAAAAAAAAAAIaZ59aKwN8gHSqF1rO/0ZXAAI2g2i1QVaa065ucbvWdrUKWAAY8g414sVd6MgmHTeZWutr6MNAAAAAAAAAAAAAAAAAAAAAAMfILzQdaBpQei5XTU2+fUIkQEpul13R1z9+C9QAJronIctLdjVS1ZX+iJAgObdm5DrTXGlGzrDs/2Il+fYIAAAAAAAAAAAAAAAAAAAADSOfQv3504gJ2C6PW1hPOGnrTr1KvWdrvxrQJgAbRqgATkGT1zc43ecb2t8+0soF/hLRzIb5AW+88j63jp9FLAAAAAAAAAAAAAAAAAAAAKfbuUXroDbMDa67QMmd7PQYv5aAtUAZzBt2O60tBWD0yvUKZ2LDaOOrHAa0xiYAmuh8iyUt2TzWbLlfkWvbqjvmEw6hy+5UtdhjoAAAAAAAAAAAAAAAAAAABXec2Gvb5haoAAAD7J36tqxd8zG4RIADT3BzaA7PDa05ikY7SgDa1RdqSRITDZ1h2b1DTPPsEAAAAAAAAAAAAAAAAAAGrtVKYo/g6MgAABPxMPdp7dyv59FLAAAAAAfKTd0xxnz1fn+1IgWqAABcbvyLrmOn0UsAAAAAAAAAAAAAAAAAB85Zf+Wa0DSgA9HncstzpaEnzLQIAAAAAAAAPn0Vmh9iw3rx1aqtrT4JgB1Pllupa9DHQAAAAAAAAAAAAAAAAAeSl03Z1ujIJg2bnE1y+SX3HQKyAAAAAAAAAAAAipVLlEd2an6UpLNh0o3dIdn+x0jzbAAAAAAAAAAAAAAAAAK5Y6BaKsSu+UZarRKZXxZTO4AAAAAAAAAAAAAAAGvSb8tHGPnT6BrSx3XlfVM7BSwAAAAAAAAAAAAAAACIl0qtaPpARIAAAAAAAAAAAAAAAAADz6GnuAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAV6Nz6rmoMivbVek7Ybx5tj6VOYp0Sii7saW1UrbbEU8uCpeK63BXLFbD6qeGu9yUyQRYyBvhPKX7p03FTrfbH0rOjXS6KltSsan3Ccyh3iJyFZmlmYY6UupGanRcVOt9sfRWUWZS89d7armKaWhqbNsPSnSld51Sc8Xt6oWq2OVz+TpvbVSsNsdxQpCNrapszOcyqWhGl8UvcVtClZi3qhb7ZBbEAItV7RV7RTohJGOgK73pUsNsvdhr1irrry1BlEWpAT+vGpd0pdOm6NXRtzw+/C7+Po7dh1tnbzlXtEVF/MD5mM+ufG/mRsZZKbl27doq+lGt1VKYvywF0pd0jXnuzlns+qVrGHNbCep1rhyz/AE28/wCfYaTjTNV7RV6bWhTs61q8Rsrfmo+ztQ+HqWvWm4TXikdqA3Ea3yFs9dq/cOcTtdLUqVt14aXdKHcqde1SJmLLlXLHXLY2HR3vU5VO2V+Jp1XZVLVfl+i2QAxRauWivWGu8JI6ezFt086ctRsMRK5d2KWpOym2qlab8uSl3SsV1loi0JpB5oyzxeuWWvR0XuVP8yqdmuXeLnOT+0z0mUw4LSVi0V+aRmGnJS7pWLPn10u6Ve0FcrHSqnXeyUy64rYbPql5U57RTrce6vaK/NLApuWNLbqQXlXVmZXMiD+x+9XbS397dvjrbLzbnqNwou7l6FtVKevy1G2RForvSbblrqtmrljgrZTfzCnPP6p/uu+aXr9uT6GnGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//EADEQAAEEAgAEBAYCAQUBAAAAAAQBAgMFAAYQFiA1FDBAUBESExUzNCFgNiIjMTKAJP/aAAgBAQABBQD/AMzFlRBwAbVBPN/TtsL+MuUpvjK3+mPcjGnEqWXmpGfTK/pmwmNFruARCilxyMlj/pd+X4qy46qb9QL+lWE6BBKquXjrpaDWn9K2wz+Ohrla6tLQkL+kKqIloUpZ/Tpxiqn9IvDPCV3VTmKFYf0jazGyl9dKZ4ys/o0srIYSZnET9eoF/IX/AEbaDEhD8gMhwpUcjJWf0W+KQqy8nVS2zV/9EtiUBrlVVXocx7F6NZL8PY+iuLU0EzmKzzmKzwWZ84nt22l/GXoGhWcja69I4+hj3MeGWhYXRNNFBHNssTV5kPRYdnnblfcAmO4GWQgWSbRKiJsx+QbMzBShio5po4I7kmAozhX2oH0LG2bXv5sXObFyGyg8BFsD5zMJMGEZLtD0xuzWCLBszcEKFKb7E5yNbYFKWZ0aqIkplgM0oJzVa7o08r5oeMsrIYzTpzZeKKqLQ2LioLQtQw3vfI/iKVMJNZTxkUvET9nav2uBBkk8dZ3A0pgY5BEpMvEciYaUIyMwX2HYTPC1/TQCKLWZsoXhLHopDPBWPG/lWMDgAENJVOT4OzXJEZYbP/EWNT4uJAFSs4VUMRNPchwhGcAacBYNq/a41ncNnkRF4IAMtFw1iRzpfYdqL+uf0DMZIRHbVTE++1WbARXGhdNQZ4us4bOiND4VrkSsevxflD3TZ2J9LgEdFYgu1WducpkZXjPCF2bufCq7dtX7XCCCYh4FIdERtHceEfYOGsqqWfsBM7Rx5pXTS+bp5vyv4TjQEtdU1iYVLr8GFW088fCi7paBuMBc1zHY1zmqDsU0WDFjlR5s3c+FV27av2uGvQMjBzaO48I+wcNa7p7Bthf0xunwpPw8KTnhScQQpcmGIg6a4pwZrVRyYROweE20KMdggcxb+FF3TLKnhPQoOcOTgMVMJKIVGWJs3c+FX27av2uFN2vNo7jwj7Bw1runsGwGeMsugEdSi0RETjdAoVWdNAWhNVmyKrAOFPCyKqd/2yi7odYQgN5rFyS+rp22VF9JnDWJf9nZmohvCr7dtX7XDX+15tHceEfYOGtd09faFeDAVVVejUxfjL03wXg7Lo1M1YDM2v8AV4VjkSpd/wBsou6bM34j8I/gorv+c1P+F2j+TuFc9Pt21ftcNf7XmzoqHcGfxQcNZb/9fr9uKT5ummEQSu6drD+cPoHmePPDM2aDYo/mA4QXJcAnCi7pdjLNX8EvjWi8NfgWILZ2KhPAO9MHZsy/Gfhr/a82QNXi8Pu5ngeFEGsAnrnKjUsClMM6KwVTDkRETpnhjIgnhdBN0asak1fNCyeE6rKDf8FytqpjJJw52z+FJylgnjsstNf+LpR54XY2N71r6GaVWtaxtgBAYMVUHiu8IVjBSvm2GCZ8nhSc8KTlP88dZjmtc2yoJ4JHxyMXI4JpVraBWvT158DyAuSys5LJzksnF0yfE0ufKij+2TddprkZpfJS5yUuclriaYmVdH9snz4IufQg+p1K1FyQMF6tYxiearWuxQQmuRrU8k6wHr4k3ANM5zDznMLOcwcTbK7OcQM5xAznGvxNwrs5vrvg3bqxMTbKxMj2mqbjNrqmIza6piM2qoajdpp0Tmuozmunxmz0zUZs9M1OZ6bOZ6bF2amdibNT4myUyJzJT4ux0+MvabEVFTrcqNamw06ZzPTZzPTY3Y6Zmc002JtFMiN2emYnNVPi7VT43aKdjW7RVMVm11TEZtdUxGbXVMRm11TEZtdUxGbXVMRm11TEZtdUxGbXVMRm11TEZtdUxGbXVMRm11TEZtdUxGbXVMRNpqmYzbKtqM2qrbkez1KYLd1psnlbZA94vrKgV5R/k3ofg7HK+oKsW8oWuEa1bjtwKjsjmrqFj8DqewATA9fsy2u1M9ENrTQFAAnsZ+ULXOULXA6cs0g4KYAhNas3DqitUChNsB3sVjw6GzMYuon/ACnVZoHVrtSR4jynMa9txrCsySOSJ3qtRG+SHydtEWYfNK/DeGnQ2utGnEQz1w5Gy31o+shbZWDZKqxS5ArKhPvexW8wjobWxgkDmgvKjVY1iu9jZZ+IdzAxNPVXGbT3kaaOKrvqRCm6qvyVVWIwu62G3lCRtlYMksbK2KG4wDTkvqtchgTzbWrFs47KpKrZfUNarnBQIMH5M0TJYSYHDEaV+E3Y4ADCHkz1tWcoVle1X3UdKS2+arDZTAVdwjbvYqWU10dFbyPgZBRVmqvWW6v7Y2tJm2W1nj0v9vae8z/4zQ3agSMSNErDIw7q/qH2MaUtsr9mRUpOFVQTnYKIOHF572MkZb6y5iqitX02theLsvL20RIi664MrEKJkLIAujq+MkhxMwdtYBYu3WXyF2RpvAO8sgkfttm9hJpRjgD56+ewsibKTK+yJrnmmzHEO2GwcHgV/Ygwver3h3FgEnN1l8C7I43IYJiJKrXYh/SWlGFYIfWl18nVTj1BWLq1UiM1SpXOVKjHaxTsTl2ox+uUzM5Zps5bp8Wgpmt5dp85dp85dp85dp8WhpsGEHEZ5ZwI58C6hWpi6hWpi6hWpi6hWpi6hWpi6hWpi6hWpi6hWpi6hWpi6hWpi6hWpi6hWpnKdbk2tVELD1r0k66ulJsHBVwoEfpZ4ICIrbWpxU6qvYiwsAPDNi9ls7kWvQ+zLsH9Ucckr6vWmsxrWsT1FtrcBeEDTiy9Ipc4c1fswpa+xSyxwss9mV6Oc57uquqirB9bUC17fVnACnw2lCZXL1VWxEgIBYBGRevsboSvSwtCrB/UiK5azWZHrHHHEz1qoipbaujmyRSRP6YCJhpKraIJ8RUVPVyyxwstNlV6Oc5y9QVeUdJWUgoCew2tOGfFYU5te/qq74uvUG0BNZ6k+5BAjPsyrB/UiK5arWpylgghHj9jVEclvrKLj2PY7pY98bqvaca9j2elnnhHjtNjmJTrCAJOkraQWtZ7PaU4li2xqyq6XqrLcqtlrboKxZ6OzvhQcLOJNk66rXZScgghGj9pmhhnit9YmgxUVF6WPfG6q2mSLI5I5Wegt9hnfKqqq9QgZBstXQDhp7bZ68MehgRIU3Vr0b4Kr0FwJ4Ox6qqgnNwQIYKP28oUUyI2GOArorxVMMY1rG+g20P/AEdNRrsETfcTyEDCc5XO6NSFVHehsRmlAqitXo1s5Zqz3HbTOljXPdXitCD9FehqJZdGqE/TO9wVURLQpTD+jXBPE2Xo9tC+eDoCIcKW1yOb7fflKJXdOuB+Gr/ItNihFwPZzopwLIM+PyCIGEDSMdHJ0a4apFb7ftJazH9FcKphrURjeo+1EAZYXZhzuEUskL6nafqYioqdezBeEsujUiUjN9unlbBBPK6ebo1MX4O6ZZY4WWWzvVXyPkf01l4ZXLX2YVlF1bQGk9f0BkOFKa5Ht9t2kx8Q/Q1qvdXjIGF0Wd+MFhtiWc/yIZpYJKraGSK1WuTomiZJEVA8Yjo1w1Z6r22/L8VZ9GuhqVZcTDxQY7LYiS/Nqr0utwCxEsIujaxViO6NQL+kX7ZZEoGAqqq9GtB+HAx72sbZbNFGk5ExMnXIEXFD1RTSwvrNpZIjXNe3hsYf16zoAJUQxrkc32vcTVWToCHUotjGsZYXIYDbG3LsF6xASjX1uujCY9jJG2erJk8Ew8nVV3hlaoFmGfHkkbZIyoHDEdFCWpNZ7U97WNsyvGHdGtKGPLZ7LJNiqrl6oRiJ1rdYllSGCKCPjYACHRWGuGivkilid0xyyQvqdpY/IZx5m7YGrC+jUC0jm9q2Yv6AHmIiqtZrUs6QDwDR9ZteKfHaa+WAvUIYQHLPdDWtX0CEOFJY9r2e07KX4mx8uvqS7B1dTCAN8uz1wMzLGsKrpfL1wv61Z7QaS0QR73Pf5I405UoGrwxYxjGN82caEuOz1WWJHNcx3k6iWjJ/aNtK+SPya3XjDVCrxQI/Q2VGGe2wpTgF8gEhRS2uRzfZ7gvxlh1hgFHS1uvDBelVEclpq0UuTjzDSdevlJPU+zXZah1/U1rnOrNZe7IYIR2enNEFOZZauSMioqL06oakc/s23mpKR01tIVYKBUBAJ6u118awQ+rMr39FeSohqKjk9kkeyKMshxRPEcQop1XrUUWI1Gp62SKOVlrqr2JNBPA7jTE+JqvZNpJ+iBwa1zlrNZlmSCCEeP2EoQUyK01ggRP+OGnmfJP7JtrlWxyuqC7Ba6oEr2+y2lEEflhWlV01K+Rlp7Je0iWLK/WYIHNajU9nfHHIwevCGf8A+VbIK5kLkD2GJgjrk1327ZsupjBa6nnmkrMf/wBNeLLmNunyRVwrLsyP7ds2fbtm435JUB/27ZsUXZYErL+SSZVREOvZ3ypQ2xKPp7cJKq+WV+Wtygbo6+6smrrtlCgtyaFMx7JGbHPOPIwTYJI/t2zZXi3cBt+SVAfn3UwWwhJiKgzY55x5BHK4K0tYwUZHdWuJrZyLEfcVMzHfOzNjnnHkYJsEkf27ZsrxbuA27aeJLWnxGiuc1jUJOt7G/kmFDGHviYEC2RqD3dgDP9RkkAktuZL9u2bPt2zYAwiMRZ7Kc/7ds2SO2MDALf7gN9u2bDfvYGQi7BNCHFbBzqXaW8662XjYL+ukT4/Dpse36l+bNs/V1/tGS/j1XuOydq1Xt3Rs/c+GzQsYXbmyMqaAFkY/DZAGNQSyX7JRBoWTwugIyxNZKV8e2/mru38Nn7nkYyF2lcbPTmNc17dt/MM9sdZXQLa2SIiJjmsdx2381d2/hLEyWL/fobK3svF5WANBH2z9XX+0ZsUDHgUMiuqtV7jxqf8AIuCI0PYs27KjtltG+Ss1wyCJPIse36l+bNs/VEpTihuWbTH6/YtTVe47J2qvrTS4OXLjK6rsQjOGz9z5gqMkvq1iPUm8P2aL6WVz0+3cL5WpVjo9de1lWeC4OVEbrCKtjtv5oTb5kX3HZsqSLGZmz9zyp/yK2q/HQ0Vs8WTbfzOX46/qi/6+FvZz1rx5FmHzbfzQUVrLBy5cZVglApmxzjpDTzQiH5tn6tRcV41ct5UI2ztH2SgCeDrq8Qgybly4xtHaI7AiIRbvmCoyfYQo204s5ZubdlR2zDtcgkXwN4BguyENe1zXN6bHt+pfmzbP1df7Rkv49V7jsnatV7d0bP3PlmryzoYYhdeOhlHvAlKB16zYkfC/sGEvFr0ZVVJrqo1FRyZd2LIINdEdFBtv5q7t/DZ+55U/5Fl7VLKhJspMQf8ANbA+SltY5I5Y82381d2/Nt/NXdv4HFxhD1YklkXfVilRUFp9ePbP1a2lDKB5erUyAIMRJfx6r3HiKNEVdcs1eXFWlfKCXAYHm3ZUdskkZExrmvbmzsg+Woc/7V0kROmEogCw35egklj1ccw1dj0VWUlYaGTbDTkgQ11+Ong9qzwe1ZD8/wBHLmpsCjOBVQaOexznMs6Bkz2ybIJjo9iPyspWBuyyqRz0ZBf1iqVskyBa+/50RES9rjC3DNdGJwuamwKMwGtNgt+FpQT/AFRmujEsKwewiStvK9yG7MuR0tiZLFG2KLL2uMLcwPZI08HtWCwbA0qwAtDzIIIx4sPpyozbUQ80CrjmGruD0VWQ1V2O/wAHtWeD2rKxDYxQa02C3yaGOeKuAtK8zLwAo5A2SRBmhNNE+3Xtc5D9k+ENMeZMxrWM/wDIX//EAEMQAAIBAgIFBwkGBAcAAwAAAAECAwARBBIQICExQSIyQlFxcnMTMDM0QFBSYZIjYHSBk7IUU2KhQ4CCg5GisQXB0f/aAAgBAQAGPwD/ACzPNKbKooQyQmLNsB+58WEU7FGdtEDs12TkMPuazHcASamnPTYkaJMMxsJRcfc10DWkl5IGmCcdBwaSRGDKwuCPuZLbmx8gaj4YnbE33LmnbeF2dpok7ydSHNzJLofuXBhF776oYGxBuKgnHOZdvb9ySTWIlvsLkL2DWnwp76/cmUjnvyF14JeF7N2H7kphk3Q+YhYnlpyG+48kr81FJ/4qWZt7uW8xLhy2xxcfcdYAeXKfMwzDoODSOhBVgCD9xpiDyU5A/LzRic7YW+4s735VrDtNEnVAZSLgEX6jqqjHkTDKfY/JRFQMgNekWvSLUEjnlOgJ93w4VdyjO2rDEN7uBWHnQcwCNtVXU2KkEGsPKDsZLnt1TJK4VRxNEQwFvm1XCxV9pAjUE2o/U2m0rXbgo30RDAF+ZoArERVpYCPmteUikDDqppJGsqjaa8pCxK5ANOFgMtnyhaiHks5avVa9VpcVIMgaoIYogIy9iTozTSAdQ4mmEGHA6i1DZHVpcPb5g1njlDAe4yxNgBcmp5j0m2dmq877ohU8G8suztoqRYg2OrPhy21DmGo8jmyqCTReRjlvyV4DUBBp45TeSOnkXnHYtF3Ysx3k6iyxOQRTyp0lU6kHiLUHc0wRHYkSAAVhfEFPM3DcOs00krEsdRZImIIpJk7LdR9xOo58vIGtHfY0vLOh2UciXlDVhc8xjlbsOoVBILuBpjDRLy4zc0R1HRY9KM1hh/UdAHWalUQryYr5gNKxSglSTRihBy5Bpws+VjIQG31B3NTC+IKw8IbrY6cwhXP5HPm0zQX2EBvcQiB2QjViR2CqXGYncBQH8bFXraVePExmWM3Gth5OmBlbtGnD+JpgPARUx+Z0YesK3zOlsOHCS+TKkGtuKjr1qOlgLhrE7RR8NdOE8MVB3NISJCzdQqCZ1UKHpfCGkfhtI8NvcMszc1FJqSRt7sSfPT4Rm38tdIWWMOAbivV0tVlhEjdS0IYwIoQLBF04epETnA5hRVgQQbEHQGUkEcRSpiV8ovxdKs8L3+XEaD4a6cJ4QqDuafK9KRtA8IaR+G0p4be4YsMuwyG57BrA+Qk2i45Jr0En0mvQSfSa2QSfSaHlYmS+641YJx0XF6BG4i40PK/NUXo5nypwQaCkY3C5J3DThtBkW0cv/tGOZLHgeB0rLE1mFRSgWuKPhrpwnhCoO5pw/wCegeENI/DaU8NvcMpBuqcgasEI6Ti9ADcNSePpjlL2jWhBO2PkHRGPjk0qQNrgsxo9ujDVG8qM2Y7AK9XkrycuGcpRxGFOaK18p3gacTGdwINR+HpwnhCoO5ph0DwhpH4bSvht7gmmvY5bL2miTqzYojmjKutMgHIY511XgJ2Srow/iaYfDNN26MNWHI4PpW+0GL/6o9ujFHsqPw9OE8IbKg7mmHQnh6Q1h6tpmbqj9wQYRO+2tAlrMwzt2nWjxKr6JtWOVDtRgRUcinkuoIpH+GTScMtsvA8Rpw1SBbl0Ia2kQbOblzaS53yG9Qmxy5NMcNkZBsFYY9cemHRHMoN4zt7Dp/g7jJp8ows8vt5J3AVNMek2zs1YIrbM127BQA1pYnGx1INSRNvRiDqmFzthapIn5rCxpg0ZKX2ONALqVhG81KqQSZQ5A2GvQSfSagZ4nABO0jQZcJ2mM0VkiZT8xosqMT8hQfEgpH8PE0FUWAFgK8kx5Q2q9ENCSOtdtegk+k0v2Em8dE1hSkTsPJ16CT6TXoJPpNQoQVO3QVYAgixFF8MpeM7QOIqzIwPzGi0cbMfkKEuLHZH7glhjkCvILXPAV63FXrkdeuR165HXrkdSyGYSErYEDzDTjEZM1eu/9a9d/wCteu167TSLiS4ZbEW0+UEKBuu2vtAq/wDCx34m1DKoHYPPbVBq64ePN12rYAPMiScmxNgBvNWGFlr1WWvVpa9Wmr0M1egmr0Mteilr0UtcyauZLW6Wv8X6a6ddOt8n0VbPJ9Fc+T6K9I/0V6V/oNemf6DXpz9Jr05+k1txB+k16xQAxFes161W3FA0CPME8AL1txB+k16c/Sa9OfpNX8uSe6a9M/0GrCZ/oNbJX+g16V/or0kn0Vskf6K3yfTXTrp1066ddOunXTrp1066ddOunXTrp1063yE92t0tf4lE53B7lCCGVr2uAR5vDShdiOb+2wIFuAwZuweamUDkOc66JGhaMBCAcxrfB9VFjAHA+A30B4obJ8bGwrZLDWaeAhPjG0aA6xBE63Nq2TQk0BiISt9x4GjDCVzBS3KrfB9Vb4PqqeCIpnh51zTQSlS4APJNxtpZ0EbBkDAA7TRBFiDYijPC0QQMRyjTId6kg/lQkSHLGdzvsq4mgr7eKyk2DA3GsmLlUpGvN6282VcAqRYg0ZsEO9FRSRGVhvDCx9rnxTDnHIvmosSu0xbDox3fSsVHHiplUEbA5qYYrM6pbI7U8CeivncCoYYAFkcfSooOMXNm7xqVMSgLg5ZKnhk5mGOelw0DZXK3dqEiYuW/zYmmEyLxVwOD1NGd6RyCoDg1xOTyW3yWamLjHADeTnrGFm2mOp+4lYZnYBRApJ6gBRx2BGYttZV6fzFEH+e9Mkguiu7kVHBAQsji/YtCQYubN3zSR4iJkiBBJyFcx1MkMTufkKWXFAPL8PAeevIMr9B6KyrdODj2kKBtJsKggA5iC/b5qSNxcOpBqWFt6MRWO76VNh3wZcoQC16M+AZczJmQmosRITbMc9Qz4ZlLol16nU1l/gpalaeUbeXIalnl2JiCV7KTEYUZnC2KUEGClHzYWFfaMNlyf63NSud7ROagTDOtmjubrTxvImVlKnkVi/CqfuJT/gqEM23DsfoosgFnOa443oySG0ZkdGqKfDAGVB9S1k/gpb0qkbnTSJZLxw/3NCKFAqj2Ao6hlO8EXBppsCMy8Y6IIII9njJHIj5R85FOg2SLUgw+TlkE3FSTy2zvvtTRwuChN7ML00rIis28ILCrQzsE+A7Vqwjgr7edmHw7hoCxzkoOg+0VlCQrQaeZnozQZc+UrtpJJ8uZVsLDQ7wZbsADmFNPNbOQAbfKjhD5PyRjyc3R5GNwU4Zhe1M53sST+dBYpyU+BtoqyxwCrTzsy/DuFLHEhdjwFCXFASS8F4L7I0ijyUvxCik8fY3A6/ksUzpKTsN9hq95K3SfVXMf669E3116ufrNbID9Rr1avVauMKK9VWvVVr1Va9VFeqiikEQRfOCGYGwNwRXPlrny1z5a58tc+WufLXPlrny1z5a58tc+WufLW+Wi7vIijrasmDV8oO12O/zGbmRcXNZYU7WO8+zGKVAyneDRmwwMkXVxXXWOX7WGhJE/aOPubKTnm4IKvK/J4INw11SNSzHcBQlxu08I6CqAANwHtJlw1o5uI4GjFNGVYayzQuVYVHFOPJP/ANT7jaSRwqgbSaMWCBA4yGizEkneTr2jWycXO6uQM0nFz7YY5U7G4ii9s8PxjXEUl5If7ivKQSX6xxHuAhjnl4IKvK1l4INw1wACSdwpZcbyV/l0EjUKo3Ae3EEXBoz4LY3GOikiFWG8HWEkMhRhxFLHjSI5OD0CDce2GSVwqjeTRiwVwOMlFmJJO8nXCQxk9bcBQe2eb4z7iAkGWQDY4o+UjJj4SDauuEJzw/DQ8jOL8V3N7USZVkl4RqavK/J4INw1wACSaEmJBii/4Y0I4kCIOA9yEEAg7waM+BHbHRV1KsN4OsHRirA3BFJDjf1KDIwZSNhHszSSuFUcTTRYa8cfFuJ8xkhTtbgKBIDzkbXPugl1ySDc4opMuzg43HXDRsSnGM7jWRGyuBfIfZCiWkm+EUXnkJ6hwHmFmxN0i4LxahHDGEQcB7qMcsYdDwNPPhAWj4pxFWOsGRirDcRQixt3X46V42DKwuCPYZIMK2SMGxfi1XOuIoIy7UJJgJZv7D3c8yfZS9fA0Yp4yp14Q17sSw9hxEQ5ua69h1xJLeOH+7V5OCMKP7n3g0U0WZeFTxRuWRHIB1YYB0m29lKoFgBYewwYod1taPEYhllYi6r0feU2IPRXZ8zTMTck3OrPiiOGRPYp4N5ZdnbRBG0Gx1VS/KiOT3lDhU776qqouSbCoYBwHKPWfY51tZWOddV4eEqe8SSanm4FiF7BqxkjkRcs+yRYlBtjNm1YJlO1HBoMNxF/eEnB5OQNYORZ5jmPmTFhrSS9fBaBnbysfEUWhl2jeh2N5mWJ+mpFOjb1Yg/lqorm7QnL7wEPCIasEHBm29lBQLACwGv9q934IN9EZzHHwRdKvG5VhuIoQY0hTwloEG4PmHYDkSjONWWFjslT3fLM/NRSTUkrHa7EnVmxZ7iaxeRwqjeTRjwWwfzKLuxZjvJ1gAxeLihq8b2KjanEa4mTfCdWGYdBwaVgdhAI93R4dD6XnaqqouSbCocOvAcr5nVKR2lm/sKzTydijYB5lZInKONxFCPG8lv5ooMCCDuI1ZI3Fw6kH86lhfejEaqAtyojk93TkHkIci6sZPMi5Z1M88lupeJoxwXii/ufO5Ac8XwGg8T7eKHeNVJuEias8H8xPds85O0LZe00Sd51fKsOXMb6CzsFUbyaMeD5b/HRkmkLseJ8wkzwOsbbmI1xJG5VhuIpYsacr8JKDKQQRcEaXcC5hOfVgnHQcUGBuCLj3ZBhB321YIB03ApVUWVQAKId88nBFqztlj4IPMZYIi3WeAoSTWll/sKKOoZSLEGjLg9h/lUY5o2RxwI1wFOeL4DV4ZBmAuYzv0OjDYwINTQtvRyNWEE7Y+QfdZZiAoFyTsAqefgzbOwas2LxM8aZFsgJ200WEBRPj40SSSTrkQwSSW35FLUsuMJReCcaEcSBFHAamSdAx4EbxV4EadOGUXaikkbI3UwsdYPG5VhuIpIsccrfzaLRTJJ80YNS4pEOSQas+HLWzgEe6xEOdMbedAAuTSy4smNOCdI0I4YwijgPMZJo+xuIouoMkPxDXEkLlT/Y1PBIqxzhL9ttWGZd6ODSOp2MAR7qZBzYRk859mtk4uaBVQ8nFz5wvEBDLWSZexhuPnIgdrREp7pmnPQWmdjcsST5oRQxlmNB8W2dvgG6gqKFUbgNgHnik0YZDwNGXBtnT4KKspDA2IPmpsM25xmHumHCA7W5b+aDyAxQ9ZrJAlutuJ9iLumSX4xRLxlouEg8zBMOg4NBgbgi490TSA3UHKvYPMCOCMseJ4Cg8tpZv7D2UggEGmlwto3+DgaMc0ZRhwPmIcxuyXQ+55nBs7chfz1wqgkncBSy43YOEdBIo1ReoD2hlnhDdXWKMmGPlY+rpUQRYjWlwrnZKLp7nhwy7oxc62bmRfGaBjS78XbafbDItoZviq0ybODjaDq4ef4HFAjcR7leRzZVBJNTTHpuTqZYIHk7oJpZcZy3/l0AAAB7cUkQMp3g0ZcF+cVZJonRupgRqYY5+auQ9o9ypCDypm0hVBJO4Cllxd0TgnE0scSBFG4D3EY54QwppcPeWPTNhmOxxmHuVF4CIaLouWPi5rkLmk4ufcxdR5KXrFGOZOxhuNYQpvz+5Y2RwkiVnxTCU8F4UAoAA3Ae6CjoGB4EXFF4cOiMeP8AlWkfCvKkVha0uWndp5ssaljaanEGKnJXfeUivTzfr1gQJpEl5IchyCTlrDs8hdznuxJJ5x0Of6TUglxErqISbM5I3ipHjdkYMu1TajLDiZioYrcykV6eb9evTzfr6ckc8iARjYrEV6eb9eswec9j56WDHcTYPRJNGHA9mcC5PZRknlC99iTRkgkzAfymNDDYywJIAk0GGEBpuPUteVkdgh4ubD8hWeKVCR8LEGvIY0MV43560rowZWFwRWGEM7pdWvlYikkE82WRQwvNXp5v16hkxMshjF7gyZqyRzyIBGNisRod/LO6pKwyMxItSTRtcNowwhndLq18rEVhHZiztAhJPZWRQGmI2Cs+dxH8zlSuRPFm7TSR4hXdOCtt+k0rZStwDY7xowwhndLq18rEUkgnmyyKGF5q9PN+vUMmJlkMYvcGTNQxEGJnEJbdnNkNCQWEg2OvzpmYgKBck15PDSyRxfIkWXrNYYQzyrZ7XDm9LNDiJih3Hy1XE0361CLGoWHG4yuK8pG9wyXBFNHDipywXMbykV6eb9evTzfr1EmJJMwzZiWzcakggxU2YyOFHlCK9PN+vWd3lKrvJIkFTRWyYkRHL/8Aor08369IJ8TOue9rSk0kkc82RhcfbUuIxk0vkEDFwZb8KaOAlE6lNgO01mOKjz1GFdmUsBvzpr43wJP21i+4ujDeLWF/1/vOh+6al/Dn9wqTvpUv4g/tGqfCXTDKosZE21heD4iNL0MS4vJJu+S6UxsYAzGz02JO2SMFT2ipMROM4Tb2udLsAPKxAlTU+GY7E5a1hO41YLwI/wBuk+EuiWAm2aSXb2XNNDMCIy1nFKykEEXBFYTuNWEY9HDKx+mmebm896AAsBuGgXUGxuL8DpwncasF4Ef7dLxyLdWFiK4mP96VHhcKSwe1yOJPCguwyNtc1hvFrC/6/wB50CQjlxuLfnUgPQdwKl/Dn9w1F8Wb/wAOlVi2KMSB+TaMD/uVg/CFYsLvyg/8G5qWB3VHdgVLeZxvgSftrF9xdGG8WknjmjVGvYFjXrEP1tRP8REex2qX8Of3CpO+lNJBOqKHsQWIr1uP63qOWadHUA7MzHSfCWvWv+j1dZWfsQ0MqZUA/JErBKOaFYCsHl/krpn7UtWNPDy61N1ibSxO6xvTeCb1hO41QiOGXIEAT7HhXoJv0KnGMR1IK5QyZKPhLoXxZv8Aw1nQfbIOT/V8q/hJ2IQmy36BrCdxqsu84IfsrGDpWTTAEiRs4J5VQSkAF41YjtF9GE7jVFImJQI6Bhd22A163H9b1Ms8yuWItYk6I4CAZb5gfhFKcRHa4spPRJ0Ybxaghmnyuua4yk72r1gk/JGpMNh42yZvzY15JjyspLdpp0gkCMELEkkbK9bj+t6BOLj+t9BmmNkWWW5r1r/o9HyIaV+yy0cbMOSHLXPSbRgf9ysH4Q0GTDS5CTzCNlfZM+X+hrihHjkzDiwFmFKym4IBB1sb4En7axfcXRhvFrC/6/3nQ/dNS/hz+4VJ30qX8Qf2jVPhLW6T6qM2FzXTa6mjhyiLJH+WcUTGLvEc1fwcr223j0x4TDnMqNdj8T1/CPsLIc3eapYZ7qjcl/kRQIIIO4jQ8CNeWQW7FqSdt8mxewVhO41YLwI/26T4S6F8Wb/w6Di4EJYC8grDpJtMQIDdYNYVDtDYdAfzWisq3UHK3zQ0skbhlYXBGjCdxqwXgR/t0YTuNWC8CP8AbpeZ+xR1mnxeJ2oGv3jRxMSfaxjaBxWhhZm5aDkE8RWG8WoZpC+d8249Rr/FPa1WghVett5NP3TUv4c/uGoYZb5Glkvat0n1VHNByovnts1RyR2XgyDgdGB/3KwfhCmd2CqouTQZWBBGwjRh3AAlJPaVrCA/Cf8A3WxUaC7tC6qL22kViPLxZMyqBtB0QpBEXcSXNQwSjK65ri4O9idDgcQaeSeHKpiKg5gdtxUiRJmYsttoFFIg6C97CRRXOm/WFc6b9YVEHvnCLm7baA8MGZcgF7gaVxH/AMfHdecBcDtFKWQo1tq77UZcKQjnaUOwVkCzNb5eUrI6ShewRihNKQ8vDqXRnByTDpVlhzlP6OWtZAkydkeShJjWHcBvftNAAWA3CsOYYc2UNfaBWGjYWZIUVtt7EDSHhgzLkAvcDQMTJCRFnkOYMOIOkTYSMFH3rcCxrDRsLMkKK229iBVjyXTc9E4fOVPGPaDWQRTD/arPjZCneOZqjjW+VFCjsGjDmGHNlDX2gUqIZAFFgBKtc6b9YVA07SmMOC15AaGeLJCDYXZTYUkUYsqjQJ8COObYQMprD2w1pQ/LGYVDBKMrrmuLg72J0uBxBotFGUbdcSKK5036wrnTfrCsuLLGXOd7BtlDEyQkRZ5DmDDiDoeKRbqwsaYLFngY5Wsw0YUYaLOUz5toFYaKQWZIwCKeIyFL2INEYcsyf0G4P5GiogkHz8jQlxzkD5m7UqKLKoAA/wAof//EACwRAAICAAYABQMFAQEAAAAAAAECABEDEBIhMVEgMDJAQRMicTNCUFJhYCP/2gAIAQIBAT8A/wCjVARD/DAWcnG9/wANhjk5MLB/hlFAZsKJ/hFFnwYg4P8ACYY2vwMLB/hAKHhcU3kswUWZ9Vf99wg3zZqYZuNrzbFPxNb9xMTVsY76dhzNb9xcUjmYrcDIO2gnqfUfufUJIAjvp/M+o/cXFI5nPsUFLmbJ4imxkd8n9ByxKpPxE9S/mYvrMw6+4T6b9RxSDvJwBh7DJQSRQmJ6zMMXq/GWF6PYAWQPIcUYajOPhRCSdzF9S/mYiatxzOIuKRzuJi7pk/6eSekfiP6zML934ywvR7DDHJzc2cwbGTixH9ByxPSn4i+pfzHdlahF/wDS9WR/RGT/AKeS+lfxH9bTC/d+MsL0ewUUBmc8M7Vm67EQgjmEMQCYoOofmYiE7iAkQKW4EKfZpEo9QFijX/koxfSPxMRDdiAkRVLcQCgB4NLdTS3U0t1NLdTS3U0t1NLdTS3U0t1NJ6M0noyj1NTzU8LN8+AEjiW8t4Qx+DNJ6mlujNLdTS3U0HqaT1NLdTS3U0t1NLdTS3U0t1COx4QaNwEHznNnwqbEtixAgY2QYCx3gbm/iDURe01Gj2ICxHIgJ1VA++8Dbt/kBY7wXW+RYCE2fGr3z5hNDxYZ3qabYkwLViAMNhUC838wBxttNJo9mBRQsSjqJgXYgxVq7gDDbaKKEZ+vKVyICDmwb4MtuzNR7Ms9mWezLPcs9yz49TdzU3c1N3NTdzU3c1N3FDn58BYCMxPmAkRXBzKgwqR7AC4qVz4GeuJd+er1z4GTrzlQmAAZkgRnJ9kCRFYHMgGMpHlAExUA58DPXEJv2qv34HUDfyVAA2zJAjOT7jDvfNzZ8lDtm12b9yooDImh5SGjniDf3CizniH48AUmBBUZK48INjJxa+4QbXmxsnIAmKgHPgZAYQRnhnasyKPtwKGTmhkqE8wADxEAxkrjJDTDNxv7ZBZzYFjUVQPAzgcQkmByOYCDmyAwgiA2Bk4tfbIKXxFgIWJ8IfvwAVmRR9oosjwkgRnJ48gMRA4Phcb37TDHJ8BcDiEk+WrkcwEHNxY9oBQGRYCFifOBIiv3mfZILYQmoz9eyDERWBjjf2QNQkn/AIguRf2mDEJ4QwNbVXxkHtS1T6hP7DFYn4IjNpFzWf6GKwYWJr3pRcD70RUJCizNbfCGKwaF6JAUmBzfoMDWSOorhrjNpFwsALM1k8IYrBozaRc1n+hms6b0mAgi5r2JrYT6h/oYrhoMS+FMViT6SJ9S+FMDgmqIMOIRyhgc/wBTNZPCkxWv4IzPBmF6BCSMQ0L2mtv6GL+kYrMFH2GAkjcVMX0zWv8AYS9sRhwYoAURxamD7mS+sm2xFPc1acRoHBNUYnqeKposOQYzBsMw7sgyBFkTE9BgZqH2GDcbiHYlAdiY4AQgRWXSNxxAbxCRxUw2IXZbiknkVMMgA2RzHIYqBzcxPQZVrX+QFkFFbHYisG4zPBmGCEEAP1Ca+MlB+mRUViABoaK1/BExQSsKKRxFBKlWEDMmxB/IhLPsAQOzGU7FeRPqdqbigltRFdCKDrbJAdTzDBAN9zEQ8r88iMpIUjkT6nam4llmaquYgJQwOa9DQua2U3Ag00Z92hlINiKi0LX4lUIjFVrQYGs+kiIgo2vzK0NsNjMQWhm+kd1PqdqYgJYtVf8AJf/EADcRAAICAQIEAgkDAwMFAAAAAAECAxEABCEQEjFRIEATFDAyMzRBcXIiUIFSYGFTgpEkNUShsf/aAAgBAwEBPwD+4y2/7Sp2/Zm4KaP7MTZ4g2P2Qmh4FP7Ix8ANH9pU7exiiaVuVaus9Qn7rhFEjsfLsduIGx4qd+AF5DoUAuTc9sOl05Hwxmq0giHOnu/UZpdL6a2Y0uDS6cCvRjJdDGwJj/Sc0EQHM5vmBK8G0sQ1KKbIYEnPU9P/AEf+zg0caJIzCzRods0ulM1kmlGDSacCvRjJdDGw/R+k4QVJBFEeRY78dsPXwaYXPH9+GjLGTUWT72agXBJ+JzRfLp/Oa0OPRMLpW3z1vT/6gzTSE6qQBjykseEDu+sHMxNc1cJpI1RwzgEqc0grTx5rWKiKjX6+GuFag/5APkDsPYKdsXm5hy3f0rItLJVySv8AYHEEa2qUK65P8GT8Tmk1QitH90nr2wEMLBBBybRRvZT9LZogV1BB6gHhpfnP5bhOSZpCf6jmm+BH+Oa7pD+fDX/H/wBo8gx4qNvCp3zS/MR/fhpCTLqfyyb4Mn4nNNpYZYQzA3ZyYeqGMxE0SbB4L/3Bvtw0vzn8twm+NJ+RzS/Lx/bNd0h/Phrjc/2UeQJs+JhxhfkkR+xxXVwCpBGK0KyOq0G6tkzL6GTce6c0WoRAY3NAmwcZI5ALAatxkkscQtmAyPUAan0rdCcEiMLDgjGWJNTEVoXzXnMv9Qyb40n5HNFqEC+jc12OMqPVgGjYyWeOIWzfxkjmR2c/U+CxljLHfLHfLHfLHfLHfLHfLHfLHfLHfLHfKXKXAB4CLylylzYYGrocsd8sd8sd8D10as5h3yx3yx3yx3yx3yx3yx3wMR0Y+EixhFe2UbeEijlCgcI6VhoZXSs2GVuMNdjlbXhXK6ZsMPAAnAK8ZX2g8TDL2wm6zY5fSs/ScvcYTl7VhPSsJ6ZscJs4F7+yK3hFcQR9RlDKHbKHbKGUMoewodsodsodsodsodsodsPKPABeAV7Qi8K1xBIwEHyJbwBfIFfAG7+2LVhN8QLwLXkiLwiuIJGA37Mt4AvlivbwKT7E3xq8C15huKjb2LDfiKrzJNngPZMNuK9PMMaHFR4CQM5jgbwngvXzDHiBQ4lvAGrAb4sPOKLPAthN+MNwbpxXp5ZjtxFAYWJ8AXKwrlcQ1YCDhFHgvXyzGz4gCcAA8JXt4Cb4jyhNDxBfYEA4VI8KnbyjHwBcqvZlcIrivXyhNngATgAHtyvlW6cAvfyRAOEEYvTyYFf2QmnRgp9OgJ+mNpFU006A40JWIScwILVwfTlJli5hZrf74dIqkg6iMHJYljqpFe+2QwmZ+UGts9VT6aiPJYniblYYNLShpZBHfQHc42lPKWjcOB1rrkcbysFUWc9WiGzalQ2SwPCRdEHoR0OJpeaNXMqqG742nQKT6eM0OmSQmNI2v3xk2neEKTuD9chjMsgQGrxY3aTkUWbw6aNdn1Chu1XksLRUbDKehGQxmWQIDV56qg/8iPBp1MojEqmxscZWVipG4OHTEPGhYczfTth0qgkHUR3ksDxEXRB6EdMbRhDTToDksKxqCJUbfoMOkC1zToLF0cfSsq8wZWXuDi6RWNLOhONplANToSPph0qJQkmVW7VeSxCOqdWB7cU99fuM1vzL/wAYqI+jQM4Qc/XBp4L+ZX/jJ/no/uuTwxNK5M6g30rJEVGpXDCuozQfH/2nBBN/pP8A8YFHNpInostk5O7PK5PfNK7JPHX1NHHAhi1JTYmSvsOER59JOp6LRGeiMukgAZRRPU5JpnjQsXQ12Oan4Gl/E5LKodYpPcaMfwchhaHWKp6b0cjPJFqpB711waN1jRz7rdM0XzKfzjQQlm/6hevbHARyFe66EYgEka6hkuRVNDvX1zTsz6pGY2S2TQzGaQiN6Ln6Y4MelRH94vYHYZqoo3lJaYKaG2Sxolcsge+2ayOR3jKoxHox0GQI8MczyAqpSqP1OaP5mP8An/5hbknLdnvJEh1DF0mCseqtksEkJAYdeh4ps6/cZq2Vp3KkEbYzL6mi2L9J0wdRkzodYjBhVrveSwJJI7jURbnvksQjAqVGvsc0TKs1swAo9cXVTqwPOTX0JyVlSVJomBver3Bx4otQS8ciqT1VsRItMed3VnHRVyGdSZFl92Q2T2OeqXus0ZXveSvHHF6GNuazbNkrKdLAoYWCbHDUMph0wDAkKbzWMrOhVgf0DNJqF2SUj9PuscimRHkV90ewcOkB3SaMr/k5qCiwxRK4YrdkZpGVZ0LEAb42mQsT6xFue+LBGJAGmQrVkg4+qYzB12C7KP8AGD0I1EUqOoVjZF9Dkuom9JJyymuY1RwsWa2JJ7nNRFHNIXE8Y275JAI1sTI3+Ac1M7Bk9HLtyC6OFxqIKdgJE6EmrGaRlXUIWIA33P2w8pmNmlLbnDpL3SaMj71k7IsMcIcMQbJH9pf/2Q==";

const AastroLogo = () => (
  <div className="flex items-center">
    <img src={AASTRO_LOGO} alt="Aastro Roofing" className="h-16 w-auto object-contain" />
  </div>
);

export const ProposalView: React.FC<ProposalViewProps> = ({
  data,
  flatMaterials, shingleMaterials, tileMaterials, metalMaterials,
  flatIncidentals, shingleIncidentals, tileIncidentals, metalIncidentals,
  flatSubs, shingleSubs, tileSubs, metalSubs,
  materialMarkup, incidentalMarkup, conditionEntries
}) => {
  // Load proposal defaults from admin settings
  const [proposal] = useState<ProposalDefaults>(() => loadProposalDefaults());

  const [scope, setScope] = useState<ScopeType>('both');
  const [slopedType, setSlopedType] = useState<SlopedType>('shingle');
  const [customScopeText, setCustomScopeText] = useState('');
  const [isEditingScope, setIsEditingScope] = useState(false);
  const [conditionNotes, setConditionNotes] = useState('');
  const [conditionOverview, setConditionOverview] = useState('');

  // --- 1. Helper: Calculate List Total ---
  const calculateListTotal = (items: MaterialItem[], markup: number) => {
    const subtotal = items.reduce((acc, item) => {
        const cost = item.unitPrice || 0;
        const itemMarkup = item.markupPercentage || 0;
        const price = cost * (1 + itemMarkup / 100);
        return acc + (item.quantity * price);
    }, 0);
    
    const tax = subtotal * 0.07;
    const totalCost = subtotal + tax;
    const totalWithMarkup = totalCost * (1 + markup / 100);
    return totalWithMarkup;
  };

  // --- 2. Calculate Grand Total ---
  const proposalTotal = useMemo(() => {
    let total = 0;
    // Flat
    if (scope === 'flat' || scope === 'both') {
      total += calculateListTotal(flatMaterials, materialMarkup);
      total += calculateListTotal(flatIncidentals, incidentalMarkup);
      total += calculateListTotal(flatSubs, 0); 
    }
    // Sloped
    if (scope === 'sloped' || scope === 'both') {
      let materials: MaterialItem[] = [];
      let incidentals: MaterialItem[] = [];
      let subs: MaterialItem[] = [];

      switch (slopedType) {
        case 'shingle': materials = shingleMaterials; incidentals = shingleIncidentals; subs = shingleSubs; break;
        case 'tile': materials = tileMaterials; incidentals = tileIncidentals; subs = tileSubs; break;
        case 'metal': materials = metalMaterials; incidentals = metalIncidentals; subs = metalSubs; break;
      }
      total += calculateListTotal(materials, materialMarkup);
      total += calculateListTotal(incidentals, incidentalMarkup);
      total += calculateListTotal(subs, 0);
    }
    return total;
  }, [scope, slopedType, flatMaterials, shingleMaterials, tileMaterials, metalMaterials, materialMarkup, incidentalMarkup]);

  // --- 3. Scope of Work Text Generator ---
  useEffect(() => {
    const generateScope = () => {
        let text = "GENERAL SCOPE OF WORK:\n";
        text += "After inspecting the property at the listed address, Aastro Roofing proposes to furnish and install all necessary materials, labor, supervision, and equipment for the following:\n\n";
        
        text += "  Remove 1 layer existing roof system and dispose of all associated debris in a proper manner.\n";
        text += "  Inspect existing roof deck for damages and repair as necessary. Additional charges may apply.\n";
        text += "  Renail wood roof decking as necessary or required by local building code.\n";
        
        if (scope === 'sloped' || scope === 'both') {
            text += "  At sloped roof sections, we will inspect metal \"L\" flashing at walls and reuse it if possible.\n";
            text += "  We will replace all necessary metal flashing, trim, vents, eaves closures, and pipe flashings to complete the roof system.\n";
        }

        text += "\nSYSTEM SPECIFICATIONS:\n";

        // Sloped Logic
        if (scope === 'sloped' || scope === 'both') {
            const matList = slopedType === 'shingle' ? shingleMaterials : slopedType === 'tile' ? tileMaterials : metalMaterials;
            const matName = slopedType.charAt(0).toUpperCase() + slopedType.slice(1);
            
            text += `\n[${matName} Roof System]\n`;
            
            if (slopedType === 'shingle') {
                // Specific ordered list for Shingles
                const getItemText = (id: string, label: string) => {
                    const item = shingleMaterials.find(m => m.id === id);
                    if (item && item.quantity > 0) {
                        const desc = item.userDescription ? item.userDescription : "Contractor Standard";
                        return `  ${label}: ${desc}\n`;
                    }
                    return "";
                };

                text += getItemText('shingles', 'Field Shingles');
                text += getItemText('underlayment', 'Underlayment');
                text += getItemText('starter', 'Starter Shingles');
                text += getItemText('ridge-cap', 'Hip & Ridge Shingles');
                text += getItemText('drip-edge-shingle', 'Drip Edge Metal');
                
                // Add any other accessories
                const specificIds = ['shingles', 'underlayment', 'starter', 'ridge-cap', 'drip-edge-shingle'];
                shingleMaterials
                    .filter(m => (m.category === 'Material' || m.category === 'Accessory') && !specificIds.includes(m.id) && m.quantity > 0)
                    .forEach(item => {
                         text += `  ${item.name}`;
                         if (item.userDescription) text += ` - ${item.userDescription}`;
                         else if (item.notes) text += ` (${item.notes})`;
                         text += "\n";
                    });

            } else if (slopedType === 'tile') {
                // Specific ordered list for Tile
                const getTileItemText = (id: string, label: string) => {
                    const item = tileMaterials.find(m => m.id === id);
                    if (item && item.quantity > 0) {
                        const desc = item.userDescription ? item.userDescription : "Contractor Standard";
                        return `  ${label}: ${desc}\n`;
                    }
                    return "";
                };

                text += getTileItemText('tile', 'Roof Tile');
                text += getTileItemText('sa-underlayment', 'Underlayment');
                text += getTileItemText('ridge-cap', 'Ridge Tile');
                text += getTileItemText('rake-edge', 'Rake Tile');
                text += getTileItemText('oxide', 'Oxide');
                text += getTileItemText('eave-closure', 'Eave Closure');
                text += getTileItemText('drip-edge', 'Drip Edge Metal');
                text += getTileItemText('valley-metal', 'Valley Metal');
                text += getTileItemText('gooseneck-10', 'Gooseneck Vents');

                // Add any remaining accessories not explicitly listed above
                const specificIds = ['tile', 'sa-underlayment', 'ridge-cap', 'rake-edge', 'oxide', 'eave-closure', 'drip-edge', 'valley-metal', 'gooseneck-10'];
                
                tileMaterials
                    .filter(m => (m.category === 'Material' || m.category === 'Accessory') && !specificIds.includes(m.id) && m.quantity > 0)
                    .forEach(item => {
                         text += `  ${item.name}`;
                         if (item.userDescription) text += ` - ${item.userDescription}`;
                         else if (item.notes) text += ` (${item.notes})`;
                         text += "\n";
                    });

            } else {
                // Default list for Metal
                matList.filter(m => m.category === 'Material' || m.category === 'Accessory').forEach(item => {
                    if (item.quantity > 0) {
                        text += `  ${item.name}`;
                        if (item.userDescription) text += ` - ${item.userDescription}`;
                        else if (item.notes) text += ` (${item.notes})`;
                        text += "\n";
                    }
                });
            }
        }

        // Flat Logic
        if (scope === 'flat' || scope === 'both') {
            text += `\n[Flat Roof System]\n`;
            flatMaterials.filter(m => m.category === 'Material' || m.category === 'Accessory').forEach(item => {
                if (item.quantity > 0) {
                    text += `  ${item.name}`;
                    if (item.notes && !item.notes.includes('Auto:')) text += ` (${item.notes})`; // Hide auto-calc notes for cleaner proposal
                    else if (item.notes) text += ` (${item.notes.split('(')[0].trim()})`; // Simplified note
                    text += "\n";
                }
            });
        }

        setCustomScopeText(text);
    };

    generateScope();
  }, [scope, slopedType, flatMaterials, shingleMaterials, tileMaterials, metalMaterials]);

  // --- 4. Measurement View Box Calculation (Reused) ---
  const { viewBox, strokeWidth, fontSize } = useMemo(() => {
    const allPoints = [
        ...data.facets.flatMap(f => f.points), 
        ...data.edges.flatMap(e => e.points),
        ...data.features.map(f => f.point)
    ];
    if (allPoints.length === 0) return { viewBox: { x: 0, y: 0, width: 100, height: 100 }, strokeWidth: 1, fontSize: 12 };

    const xs = allPoints.map(p => p.x);
    const ys = allPoints.map(p => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const contentW = maxX - minX;
    const contentH = maxY - minY;
    const paddingX = Math.max(contentW * 0.10, 50); 
    const paddingY = Math.max(contentH * 0.10, 50);
    const viewW = contentW + (paddingX * 2);
    const viewH = contentH + (paddingY * 2);
    const centerX = minX + contentW / 2;
    const centerY = minY + contentH / 2;

    return { 
        viewBox: { x: centerX - viewW / 2, y: centerY - viewH / 2, width: viewW, height: viewH },
        strokeWidth: Math.max(2, viewW / 250),
        fontSize: Math.max(12, viewW / 40)
    };
  }, [data]);

  // --- Calculate Measurement Stats ---
  const edgeGroups: Record<string, number> = {};
  data.edges.forEach(e => {
      const ftLen = calculatePathLength(e.points) / data.scale;
      edgeGroups[e.type] = (edgeGroups[e.type] || 0) + ftLen;
  });

  const handlePrint = () => {
    window.print();
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  return (
    <div className="flex flex-col items-center bg-slate-900 min-h-screen pb-20">
      
      {/* Configuration Header (No Print) */}
      <div className="w-full max-w-5xl bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-xl mb-8 mt-6 no-print">
        <h2 className="text-xl font-bold text-white mb-4 flex items-center">
          <FileText className="mr-2 text-blue-400" /> Proposal Configuration
        </h2>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <label className="block text-sm font-bold text-slate-400 uppercase mb-3">Scope Configuration</label>
            <div className="flex gap-2 mb-4">
              <button onClick={() => setScope('flat')} className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${scope === 'flat' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>Flat Only</button>
              <button onClick={() => setScope('sloped')} className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${scope === 'sloped' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>Sloped Only</button>
              <button onClick={() => setScope('both')} className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${scope === 'both' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>Both</button>
            </div>
            
            {(scope === 'sloped' || scope === 'both') && (
               <div className="flex gap-2">
                  <button onClick={() => setSlopedType('shingle')} className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${slopedType === 'shingle' ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'}`}>Shingle</button>
                  <button onClick={() => setSlopedType('tile')} className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${slopedType === 'tile' ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'}`}>Tile</button>
                  <button onClick={() => setSlopedType('metal')} className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${slopedType === 'metal' ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'}`}>Metal</button>
               </div>
            )}
          </div>

          <div className="flex flex-col">
             <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-bold text-slate-400 uppercase">Edit Scope Text</label>
                <button onClick={() => setIsEditingScope(!isEditingScope)} className="text-xs text-blue-400 flex items-center hover:text-blue-300">
                    <Edit3 size={12} className="mr-1"/> {isEditingScope ? 'Done' : 'Edit'}
                </button>
             </div>
             {isEditingScope && (
                 <textarea 
                    value={customScopeText}
                    onChange={(e) => setCustomScopeText(e.target.value)}
                    className="w-full h-48 bg-slate-900 border border-slate-600 rounded p-2 text-xs text-slate-300 font-mono"
                 />
             )}
             {!isEditingScope && (
                 <div className="w-full h-48 bg-slate-900/50 border border-slate-700 rounded p-3 text-xs text-slate-400 overflow-y-auto whitespace-pre-wrap">
                     {customScopeText}
                 </div>
             )}
          </div>

          {/* Condition report notes */}
          {conditionEntries && conditionEntries.length > 0 && (
            <div className="flex flex-col mt-4">
              <label className="block text-sm font-bold text-slate-400 uppercase mb-2">Condition Report Overview (printed under title)</label>
              <textarea
                value={conditionOverview}
                onChange={e => setConditionOverview(e.target.value)}
                rows={2}
                className="w-full bg-slate-900 border border-slate-600 rounded p-2 text-xs text-slate-300 font-mono resize-y mb-3"
                placeholder="Brief overview of the roof's current condition..."
              />
              <label className="block text-sm font-bold text-slate-400 uppercase mb-2">Additional Notes (printed at end of report)</label>
              <textarea
                value={conditionNotes}
                onChange={e => setConditionNotes(e.target.value)}
                rows={2}
                className="w-full bg-slate-900 border border-slate-600 rounded p-2 text-xs text-slate-300 font-mono resize-y"
                placeholder="Add observations, recommendations, or summary notes..."
              />
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-700 flex justify-between items-center">
           <div className="text-2xl font-bold text-emerald-400">
             {formatCurrency(proposalTotal)}
           </div>
           <button onClick={handlePrint} className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-lg font-bold flex items-center shadow-lg hover:scale-105 transition-transform">
             <Printer size={18} className="mr-2" /> Print Proposal
           </button>
        </div>
      </div>

      {/* --- PAGE 1: CONTRACT & SCOPE --- */}
      <div id="proposal-document" className="bg-white text-black shadow-2xl relative print:shadow-none mx-auto">
        <style>{`
            @media print {
                @page { size: portrait; margin: 0.5in; }
                .page-break { page-break-before: always; }
                .no-print { display: none; }
                body { background: white; }
                #proposal-document { box-shadow: none; }
            }
            .proposal-page {
                width: 8.5in;
                min-height: 11in;
                padding: 0.5in;
                background: white;
                position: relative;
            }
        `}</style>

        <div className="proposal-page">
            {/* Header */}
            <div className="flex justify-between items-start border-b-4 border-red-700 pb-4 mb-6">
                <div className="flex flex-col">
                    <AastroLogo />
                    <div className="text-xs font-bold text-gray-700 mt-2">
                        {proposal.address.split('\n').map((line, i) => (
                            <span key={i}>{line}{i < proposal.address.split('\n').length - 1 && <br/>}</span>
                        ))}
                        <br/>License: {proposal.licenseNumber}
                    </div>
                </div>
                <div className="text-right">
                    <div className="text-lg font-bold text-blue-900">{proposal.phone}</div>
                    <div className="text-xs text-gray-600 uppercase tracking-wider mb-2">{proposal.website}</div>
                    <div className="bg-gray-100 p-3 rounded border border-gray-200 text-left w-64">
                        <div className="text-[10px] text-gray-500 uppercase font-bold">Prepared For:</div>
                        <div className="font-bold text-sm">{data.customer.name}</div>
                        <div className="text-xs">{data.customer.address}</div>
                        <div className="text-xs">{data.customer.phone}</div>
                    </div>
                </div>
            </div>

            {/* Title */}
            <div className="text-center mb-6">
                <h2 className="text-2xl font-bold uppercase text-blue-900 border-b-2 border-gray-300 inline-block px-8 pb-1">
                    Proposal & Contract
                </h2>
            </div>

            {/* Scope of Work */}
            <div className="mb-6">
                <h3 className="bg-blue-900 text-white px-2 py-1 font-bold uppercase text-xs mb-3">Scope of Work</h3>
                <div className="text-[10px] leading-relaxed whitespace-pre-wrap font-medium text-gray-800">
                    {customScopeText}
                </div>
            </div>

            {/* Cost & Schedule */}
            <div className="grid grid-cols-2 gap-6 mb-6">
                <div className="border-2 border-gray-200 p-4 rounded text-center bg-gray-50">
                    <div className="text-xs text-gray-500 uppercase font-bold">Total Contract Price</div>
                    <div className="text-3xl font-black text-blue-900 my-2">{formatCurrency(proposalTotal)}</div>
                </div>
                <div className="text-[10px] border border-gray-300">
                    <div className="flex border-b border-gray-300 font-bold bg-gray-100"><div className="w-3/4 p-1 border-r">Milestone</div><div className="w-1/4 p-1 text-center">Amount</div></div>
                    {proposal.paymentMilestones.map((m, i) => (
                        <div key={i} className={`flex ${i === proposal.paymentMilestones.length - 1 ? 'bg-yellow-50 font-bold' : 'border-b border-gray-300'}`}>
                            <div className="w-3/4 p-1">{m.label}</div>
                            <div className="w-1/4 p-1 text-right">{formatCurrency(proposalTotal * m.pct / 100)}</div>
                        </div>
                    ))}
                </div>
            </div>


            {/* Signatures */}
            <div className="mt-auto pt-4 border-t-2 border-gray-800">
               <div className="grid grid-cols-2 gap-12">
                  <div>
                     <div className="border-b border-black h-8"></div>
                     <div className="flex justify-between mt-1 text-[10px] font-bold uppercase"><span>{proposal.companyName}</span><span>Date</span></div>
                  </div>
                  <div>
                     <div className="border-b border-black h-8"></div>
                     <div className="flex justify-between mt-1 text-[10px] font-bold uppercase"><span>Owner Acceptance</span><span>Date</span></div>
                  </div>
               </div>
            </div>
        </div>

        {/* --- PAGE 2: MEASUREMENT REPORT --- */}
        <div className="proposal-page page-break flex flex-col">
            <div className="flex justify-between items-center border-b-4 border-blue-900 pb-2 mb-4">
                <AastroLogo />
                <h2 className="text-xl font-bold uppercase text-gray-700">Roof Measurement Report</h2>
            </div>

            {/* Stats Summary */}
            <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-gray-100 p-3 rounded border border-gray-300 text-center">
                    <div className="text-[10px] uppercase font-bold text-gray-500">Total Squares</div>
                    <div className="text-2xl font-bold text-blue-900">{formatNumber((data.totalArea + data.totalAreaPitch)/100)}</div>
                </div>
                <div className="bg-gray-100 p-3 rounded border border-gray-300 text-center">
                    <div className="text-[10px] uppercase font-bold text-gray-500">Flat Area</div>
                    <div className="text-xl font-bold text-gray-800">{formatNumber(data.totalArea)} sq ft</div>
                </div>
                <div className="bg-gray-100 p-3 rounded border border-gray-300 text-center">
                    <div className="text-[10px] uppercase font-bold text-gray-500">Pitched Area</div>
                    <div className="text-xl font-bold text-gray-800">{formatNumber(data.totalAreaPitch)} sq ft</div>
                </div>
            </div>

            {/* Primary Image with Overlay */}
            <div className="flex-1 relative border-2 border-gray-300 rounded-lg overflow-hidden bg-gray-50 mb-6">
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="relative w-full h-full">
                        <img 
                            src={data.image} 
                            className="w-full h-full object-contain"
                            alt="Roof Satellite View" 
                        />
                        {/* Render SVG Overlay on top of report image */}
                        <svg 
                            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
                            className="absolute inset-0 w-full h-full pointer-events-none"
                            preserveAspectRatio="xMidYMid meet"
                        >
                            {data.facets.map(f => (
                                <polygon 
                                    key={f.id}
                                    points={f.points.map(p => `${p.x},${p.y}`).join(' ')}
                                    fill={getFacetColor(f.type).replace('0.4', '0.2')}
                                    stroke={getFacetColor(f.type).replace('0.3', '1').replace('0.4', '1')}
                                    strokeWidth={strokeWidth}
                                />
                            ))}
                            {data.edges.map(e => (
                                <polyline 
                                    key={e.id}
                                    points={e.points.map(p => `${p.x},${p.y}`).join(' ')}
                                    fill="none"
                                    stroke={getEdgeColor(e.type)}
                                    strokeWidth={strokeWidth * 1.5}
                                />
                            ))}
                            {data.features.map(f => (
                                <circle 
                                    key={f.id} 
                                    cx={f.point.x} cy={f.point.y} 
                                    r={strokeWidth * 3} 
                                    fill={getFeatureColor(f.type)} 
                                    stroke="black" strokeWidth={strokeWidth/2}
                                />
                            ))}
                        </svg>
                    </div>
                </div>
                <div className="absolute bottom-2 right-2 bg-white/80 px-2 py-1 text-[10px] rounded border border-gray-300">
                    Scale: 1" = approx {Math.round(100 / (data.scale * 12))} ft
                </div>
            </div>

            {/* Linear Measurements Table */}
            <div className="mb-4">
                <h4 className="font-bold text-sm uppercase text-blue-900 border-b border-gray-300 mb-2">Linear Measurements</h4>
                <div className="columns-2 md:columns-3 gap-4">
                    {Object.entries(edgeGroups).map(([type, len]) => (
                        <div key={type} className="flex justify-between text-xs py-1 border-b border-gray-100 break-inside-avoid">
                            <span className="flex items-center">
                                <div className="w-2 h-2 rounded-full mr-2" style={{backgroundColor: getEdgeColor(type)}}></div>
                                {type}
                            </span>
                            <span className="font-mono font-bold">{formatNumber(len)}'</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* AI Summary (if available) */}
            {data.analysis && (
                <div className="mt-auto bg-blue-50 border border-blue-200 p-3 rounded">
                    <h4 className="font-bold text-xs text-blue-800 mb-1">AI Roof Assessment</h4>
                    <p className="text-[10px] text-gray-700 leading-tight">{data.analysis.summary}</p>
                </div>
            )}
        </div>

        {/* --- LAST PAGE: ROOF CONDITION REPORT --- */}
        {conditionEntries && conditionEntries.length > 0 && (
          <div className="proposal-page page-break flex flex-col">
            <div className="flex justify-between items-center border-b-4 border-blue-900 pb-2 mb-4">
                <AastroLogo />
                <h2 className="text-xl font-bold uppercase text-gray-700">Roof Condition Report</h2>
            </div>
            {conditionOverview && (
              <p className="text-sm text-gray-700 mb-4 leading-relaxed">{conditionOverview}</p>
            )}
            {conditionEntries.map((entry, idx) => (
              <div key={entry.id} className="mb-6 break-inside-avoid">
                {entry.title && (
                  <h3 className="text-sm font-bold text-gray-900 mb-1.5 border-b border-gray-200 pb-1">{entry.title}</h3>
                )}
                <div className={`grid gap-2 mb-2 ${entry.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  {entry.images.map((img, i) => (
                    <img key={i} src={img} alt={`Condition ${idx + 1}-${i + 1}`} className="w-full rounded border border-gray-300 object-cover" style={{ maxHeight: entry.images.length === 1 ? '350px' : '200px' }} />
                  ))}
                </div>
                {entry.description && (
                  <p className="text-xs text-gray-700 italic mt-1 border-l-2 border-gray-400 pl-2">{entry.description}</p>
                )}
              </div>
            ))}
            {conditionNotes && (
              <div className="mt-4 pt-3 border-t border-gray-300">
                <h4 className="text-xs font-bold text-gray-700 uppercase mb-1">Additional Notes</h4>
                <p className="text-xs text-gray-600 whitespace-pre-wrap">{conditionNotes}</p>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};