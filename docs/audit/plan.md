# WP Paint • Page audit and design plan

The public HTML at https://wppaint.com matched the original Vercel build (6040039) on all 64 routes. Each returned 200 and an X-Robots-Tag of noindex, nofollow. The deployed robots.txt disallows all paths and the sitemap contains zero URLs. No production changes are part of this review.

## Priorities

1. Preserve Concept A’s opening, typography, indigo and gold. Replace the short text lists with locally stored photography, visible choices and useful next steps. Keep the three audiences equal.
2. Write distinct decision guides per service and local planning examples per community. Use the previous keyword research as intent, without claiming volume. Link related topics within the body. Keep the estimate first on conversion pages.
3. Treat example photography as inspiration. Hold project claims, dated case studies and reviews until owners provide evidence and usage permission. Label illustrative examples. Verify coverage, scope, hours, pricing, privacy practices and intake before launch.
4. Validate rendering, links, local images, metadata, keyboard navigation, forms and mobile layouts. After approval, coordinate the route status, robots meta, HTTP header, robots.txt and sitemap in one release. Keep unverified or duplicative pages out of the initial search rollout. Check redirects and canonical host on Vercel and inspect representative URLs in Search Console.

Main word counts include headings, interactive labels and expandable text but exclude the header, footer, scripts and markup. Photos count distinct WebP image elements, including switcher choices. 62 pages were under 200 words and 62 had one photo or fewer. The interior service pages shared a generic quote paragraph. The city pages usually offered one short scenario. The project hub lacked a visual index. Three guides pointed to nonlocal competitor advice. These counts describe the original layout, not a ranking target. See [Google’s search guidance](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), [image practices](https://developers.google.com/search/docs/appearance/google-images) and [indexing controls](https://developers.google.com/search/docs/crawling-indexing/block-indexing).

## Page decisions

|Route|Search intent|Words|Photos|H2s|Expansion|Image subjects|
|---|---|---:|---:|---:|---|---|
/ | North County San Diego painters | 349 | 4 | 4 | Give each audience a visual route, show preparation, finishes, regional links, tools and guides | home, lounge, studio, commons
/about/ | West Pacific Painting Inc | 111 | 1 | 3 | Connect Vista identity and license lookup to who approves work on a home, business or community | brush, plans, commons
/services/ | painting services North County San Diego | 121 | 1 | 4 | Group sixteen services by property and surface with a mixed project example | teal, island, boardroom
/service-areas/ | North County painting service areas | 130 | 1 | 4 | Organize communities by geography and explain overlapping mailing areas | palms, garden, block
/projects/ | San Diego painting projects | 173 | 2 | 5 | Turn the text directory into a filterable visual index and explain matching photo angles | entry, blue, rails
/reviews/ | West Pacific Painting reviews | 94 | 1 | 3 | Explain how to evaluate a comparable reference without inventing reviews | lounge, hall, shop
/our-process/ | professional painting process | 115 | 1 | 3 | Take a scoped project from first walk to an annotated closeout | plans, plaster, sleeve
/faq/ | painting contractor FAQs | 151 | 1 | 5 | Answer practical questions about occupancy, materials, approvals and estimates | lime, blue, palms
/contact/ | West Pacific Painting contact | 176 | 1 | 5 | Match call, message and walkthrough requests to a concrete example | studio, plans, shop
/free-estimate/ | free painting estimate | 204 | 0 | 5 | Show what to photograph, what to omit and a useful short scope | plans, flake, veranda
/services/residential-painting/ | residential painting San Diego | 157 | 1 | 4 | Set room priorities and split a home repaint into occupied phases | lounge, entry, green
/services/interior-painting/ | interior painters San Diego | 150 | 1 | 4 | Compare sheen, repair visibility, ceiling edges and full wall coverage | green, plaster, hall
/services/exterior-painting/ | exterior house painting San Diego | 146 | 1 | 4 | Map each elevation and separate access, repair and finish decisions | trim, flake, eaves
/services/cabinet-refinishing/ | cabinet refinishing San Diego | 150 | 1 | 4 | Break down door counts, samples, hardware and reassembly | blue, whitework, island
/services/commercial-painting/ | commercial painting contractors San Diego | 150 | 1 | 4 | Separate tenant responsibility, access windows and handover by zone | studio, shop, stock
/services/office-painting/ | office painting San Diego | 143 | 1 | 4 | Map room downtime, desk moves and staggered approvals | boardroom, suite, meeting
/services/retail-painting/ | retail store painting San Diego | 132 | 1 | 4 | Plan displays, signs, threshold finishes and opening times | shop, rack, teal
/services/warehouse-painting/ | warehouse painters San Diego | 133 | 1 | 4 | Estimate reachable surface by bay and plan warehouse access | racks, stock, plans
/services/hoa-painting/ | HOA painting contractors San Diego | 152 | 1 | 4 | Create comparable bid units and resident notice sequence | commons, block, rails
/services/condominium-painting/ | condominium painting San Diego | 140 | 1 | 4 | Assign both sides of the unit boundary and coordinate shared access | balcony, corridor, rails
/services/multifamily-painting/ | multifamily painting San Diego | 133 | 1 | 4 | Create a repeatable turnover scope with exceptions by unit | block, hall, corridor
/services/drywall-repair/ | drywall repair and painting San Diego | 142 | 1 | 4 | Distinguish patch, texture, primer and full wall repaint | drywall, plaster, lounge
/services/stucco-painting/ | stucco painting San Diego | 136 | 1 | 4 | Document stucco texture, discoloration and sample boundaries | adobe, cracks, shade
/services/wood-staining/ | wood staining San Diego | 137 | 1 | 4 | Compare transparent and opaque finishes on weathered wood | veranda, stain, fence
/services/deck-fence-staining/ | deck and fence staining San Diego | 136 | 1 | 4 | Work out fence faces, stairs and foot traffic requirements | patio, decking, fence
/services/trim-door-painting/ | door and trim painting San Diego | 147 | 1 | 4 | Inventory faces, hardware, profile and closing time | entry, lime, brush
/service-areas/vista/ | painters in vista, ca | 119 | 1 | 3 | Map separate storefront and residential entrances in Vista | shop, entry, hall
/service-areas/oceanside/ | painters in oceanside, ca | 113 | 1 | 3 | Compare sheltered and exposed trim in Oceanside | palms, flake, shutter
/service-areas/carlsbad/ | painters in carlsbad, ca | 106 | 1 | 3 | Coordinate Village and Barrio loading access and shared color approvals | shop, suite, boardroom
/service-areas/san-marcos/ | painters in san marcos, ca | 105 | 1 | 3 | Create a unit turnover calendar around flooring and key release | block, corridor, green
/service-areas/escondido/ | painters in escondido, ca | 115 | 1 | 3 | Build an architectural detail inventory for older Escondido properties | eaves, entry, shutter
/service-areas/encinitas/ | painters in encinitas, ca | 108 | 1 | 3 | Phase an occupied Encinitas interior through connecting rooms | lounge, hall, bedroom
/service-areas/poway/ | painters in poway, ca | 114 | 1 | 3 | Price garage trim, overhead beams and fence runs independently | garage, patio, fence
/service-areas/lake-san-marcos/ | painters in lake san marcos, ca | 112 | 1 | 3 | Map the balcony boundary and owner access for a lakeside condo | rails, balcony, corridor
/service-areas/rancho-bernardo/ | painters in rancho bernardo, ca | 114 | 1 | 3 | Distinguish color approval from the board vote on bid scope | commons, shade, plans
/service-areas/bonsall/ | painters in bonsall, ca | 105 | 1 | 3 | Count rails and accessible sides of long fence runs | fence, bench, decking
/service-areas/fallbrook/ | painters in fallbrook, ca | 104 | 1 | 3 | Phase residence, detached garage and guest building | garden, garage, veranda
/service-areas/rancho-santa-fe/ | painters in rancho santa fe, ca | 108 | 1 | 3 | Build a parcel specific exterior sample and approval record | entry, shade, garden
/service-areas/solana-beach/ | painters in solana beach, ca | 108 | 1 | 3 | Plan display removal and customer access on a shopping street | shop, rack, boardroom
/service-areas/del-mar/ | painters in del mar, ca | 104 | 1 | 3 | Record narrow side yard access without presuming neighbor permission | adobe, eaves, garden
/service-areas/cardiff-by-the-sea/ | painters in cardiff-by-the-sea, ca | 107 | 1 | 3 | Compare street height with a downslope rear elevation | patio, rails, palms
/service-areas/carmel-valley/ | painters in carmel valley, san diego | 114 | 1 | 3 | Build a room handover sequence for a working suite | meeting, suite, studio
/service-areas/rancho-penasquitos/ | painters in rancho peñasquitos, ca | 119 | 1 | 3 | Compare cabinet finishes with fixed stone and adjoining rooms | island, navy, whitework
/service-areas/valley-center/ | painters in valley center, ca | 102 | 1 | 3 | Map distinct outbuildings and optional phases on a large parcel | veranda, garage, stock
/projects/exterior-home-transformation/ | exterior repaint before and after | 105 | 1 | 3 | Compare exterior repair boundaries and fascia from matched angles | adobe, flake, trim
/projects/interior-home-repaint/ | interior repaint before and after | 104 | 1 | 3 | Read a side lit repair and check trim boundaries | hall, plaster, lounge
/projects/kitchen-cabinet-refinishing/ | kitchen cabinet refinishing before and after | 103 | 1 | 3 | Identify which cabinet parts and finish details have changed | navy, blue, whitework
/projects/hoa-community-repaint/ | HOA repaint project | 104 | 1 | 3 | Pair a wide building view with a representative unit detail | pool, rails, block
/projects/commercial-property-painting/ | commercial painting case study | 94 | 1 | 3 | Read a commercial finish example alongside a shift plan | suite, shop, meeting
/projects/wood-restoration-staining/ | wood restoration before and after | 107 | 1 | 3 | Compare preparation, grain and exposure on an exterior wood sample | decking, stain, veranda
/resources/house-painting-cost-san-diego/ | house painting cost San Diego | 133 | 1 | 3 | Normalize two house proposals with an allowance example | trim, plans, lounge
/resources/interior-painting-cost/ | interior painting cost San Diego | 128 | 1 | 3 | Work through a net wall, ceiling and trim calculation | bedroom, hall, sleeve
/resources/exterior-painting-cost/ | exterior painting cost San Diego | 118 | 1 | 3 | Estimate gables and break access costs out by elevation | garage, eaves, cracks
/resources/cabinet-refinishing-vs-replacement/ | cabinet refinishing vs replacement | 130 | 1 | 3 | Compare refinishing, refacing and replacement against specific defects | whitework, blue, island
/resources/how-often-to-repaint-house/ | how often to repaint a house | 121 | 1 | 3 | Keep a repeat inspection log and decide which changes warrant review | shutter, flake, palms
/resources/exterior-paint-for-southern-california/ | exterior paint Southern California | 121 | 1 | 3 | Read a coating data sheet against the material and exposure | shade, adobe, eaves
/resources/prepare-for-professional-painting/ | prepare for professional painters | 120 | 1 | 3 | Assign tasks in the week before work, on arrival and at handover | plans, hall, lounge
/resources/hoa-painting-planning-guide/ | HOA painting planning guide | 120 | 1 | 3 | Give boards a sample scope, comparison method and notification template | commons, meeting, balcony
/tools/painting-cost-calculator/ | painting cost calculator | 115 | 0 | 2 | Explain input sensitivity and options for work outside the model | plans, lounge, trim
/tools/color-visualizer/ | paint color visualizer | 108 | 0 | 2 | Pair on screen palettes with a physical sample test | green, lime, navy
/tools/paint-quantity-calculator/ | paint quantity calculator | 103 | 0 | 2 | Calculate net area and round purchases separately by finish | sleeve, hall, bedroom
/tools/service-area-checker/ | painting service ZIP code checker | 105 | 0 | 2 | Explain shared ZIPs, out of area results and manager addresses | palms, garage, commons
/privacy-policy/ | West Pacific Painting privacy policy | 106 | 1 | 3 | Explain contact choices, attachments, local tools and correction requests | plans, entry, hall
/terms/ | West Pacific Painting website terms | 88 | 1 | 3 | Separate illustrations, estimates, appointments and agreed project scope | brush, plans, shade
