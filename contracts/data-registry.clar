(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-DATASET-NAME u101)
(define-constant ERR-INVALID-MAX-CONTRIBUTORS u102)
(define-constant ERR-INVALID-CONTRIB-AMOUNT u103)
(define-constant ERR-INVALID-CYCLE-DUR u104)
(define-constant ERR-INVALID-PENALTY-RATE u105)
(define-constant ERR-DATASET-ALREADY-EXISTS u106)
(define-constant ERR-DATASET-NOT-FOUND u107)
(define-constant ERR-INVALID-TIMESTAMP u108)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u109)
(define-constant ERR-INVALID-MIN-CONTRIB u110)
(define-constant ERR-INVALID-MAX-ACCESS u111)
(define-constant ERR-DATASET-UPDATE-NOT-ALLOWED u112)
(define-constant ERR-INVALID-UPDATE-PARAM u113)
(define-constant ERR-MAX-DATASETS-EXCEEDED u114)
(define-constant ERR-INVALID-DATASET-TYPE u115)
(define-constant ERR-INVALID-ACCESS-RATE u116)
(define-constant ERR-INVALID-GRACE-PERIOD u117)
(define-constant ERR-INVALID-LOCATION u118)
(define-constant ERR-INVALID-CURRENCY u119)
(define-constant ERR-INVALID-STATUS u120)
(define-constant ERR-INVALID-DESCRIPTION u121)
(define-constant ERR-INVALID-IPFS-HASH u122)
(define-constant ERR-INVALID-TRIAL-PHASE u123)
(define-constant ERR-INVALID-CONDITION u124)
(define-constant ERR-INVALID-SAMPLE-SIZE u125)
(define-constant ERR-INVALID-START-DATE u126)
(define-constant ERR-INVALID-END-DATE u127)
(define-constant ERR-INVALID-PROTOCOL u128)
(define-constant ERR-INVALID-OWNER u129)
(define-constant ERR-INVALID-VERIFIER u130)
(define-constant ERR-INVALID-REVIEW-THRESHOLD u131)
(define-constant ERR-INVALID-ANONYMIZATION-LEVEL u132)
(define-constant ERR-INVALID-DATA-FORMAT u133)
(define-constant ERR-INVALID-LICENSE u134)
(define-constant ERR-INVALID-KEYWORDS u135)
(define-constant ERR-INVALID-UPDATE-REASON u136)
(define-constant ERR-INVALID-ACCESS-FEE u137)
(define-constant ERR-INVALID-REVENUE-SPLIT u138)
(define-constant ERR-INVALID-EXPIRY u139)
(define-constant ERR-INVALID-METADATA u140)

(define-data-var next-dataset-id uint u0)
(define-data-var max-datasets uint u10000)
(define-data-var registration-fee uint u500)
(define-data-var authority-contract (optional principal) none)

(define-map datasets
  uint
  {
    name: (string-utf8 100),
    description: (string-utf8 500),
    ipfs-hash: (string-ascii 64),
    trial-phase: (string-utf8 50),
    condition: (string-utf8 100),
    sample-size: uint,
    start-date: uint,
    end-date: uint,
    protocol: (string-utf8 200),
    max-contributors: uint,
    contrib-amount: uint,
    cycle-duration: uint,
    penalty-rate: uint,
    access-rate: uint,
    review-threshold: uint,
    timestamp: uint,
    owner: principal,
    dataset-type: (string-utf8 50),
    grace-period: uint,
    location: (string-utf8 100),
    currency: (string-utf8 20),
    status: bool,
    min-contrib: uint,
    max-access: uint,
    anonymization-level: uint,
    data-format: (string-utf8 50),
    license: (string-utf8 100),
    keywords: (list 10 (string-utf8 50)),
    access-fee: uint,
    revenue-split: uint,
    expiry: uint
  }
)

(define-map datasets-by-name
  (string-utf8 100)
  uint)

(define-map dataset-updates
  uint
  {
    update-name: (string-utf8 100),
    update-description: (string-utf8 500),
    update-ipfs-hash: (string-ascii 64),
    update-timestamp: uint,
    updater: principal,
    update-reason: (string-utf8 200)
  }
)

(define-read-only (get-dataset (id uint))
  (map-get? datasets id)
)

(define-read-only (get-dataset-updates (id uint))
  (map-get? dataset-updates id)
)

(define-read-only (is-dataset-registered (name (string-utf8 100)))
  (is-some (map-get? datasets-by-name name))
)

(define-private (validate-name (name (string-utf8 100)))
  (if (and (> (len name) u0) (<= (len name) u100))
      (ok true)
      (err ERR-INVALID-DATASET-NAME))
)

(define-private (validate-description (desc (string-utf8 500)))
  (if (and (> (len desc) u0) (<= (len desc) u500))
      (ok true)
      (err ERR-INVALID-DESCRIPTION))
)

(define-private (validate-ipfs-hash (hash (string-ascii 64)))
  (if (and (> (len hash) u0) (<= (len hash) u64))
      (ok true)
      (err ERR-INVALID-IPFS-HASH))
)

(define-private (validate-trial-phase (phase (string-utf8 50)))
  (if (and (> (len phase) u0) (<= (len phase) u50))
      (ok true)
      (err ERR-INVALID-TRIAL-PHASE))
)

(define-private (validate-condition (cond (string-utf8 100)))
  (if (and (> (len cond) u0) (<= (len cond) u100))
      (ok true)
      (err ERR-INVALID-CONDITION))
)

(define-private (validate-sample-size (size uint))
  (if (> size u0)
      (ok true)
      (err ERR-INVALID-SAMPLE-SIZE))
)

(define-private (validate-start-date (date uint))
  (if (> date u0)
      (ok true)
      (err ERR-INVALID-START-DATE))
)

(define-private (validate-end-date (date uint))
  (if (> date u0)
      (ok true)
      (err ERR-INVALID-END-DATE))
)

(define-private (validate-protocol (prot (string-utf8 200)))
  (if (and (> (len prot) u0) (<= (len prot) u200))
      (ok true)
      (err ERR-INVALID-PROTOCOL))
)

(define-private (validate-max-contributors (contributors uint))
  (if (and (> contributors u0) (<= contributors u100))
      (ok true)
      (err ERR-INVALID-MAX-CONTRIBUTORS))
)

(define-private (validate-contrib-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR-INVALID-CONTRIB-AMOUNT))
)

(define-private (validate-cycle-duration (duration uint))
  (if (> duration u0)
      (ok true)
      (err ERR-INVALID-CYCLE-DUR))
)

(define-private (validate-penalty-rate (rate uint))
  (if (<= rate u100)
      (ok true)
      (err ERR-INVALID-PENALTY-RATE))
)

(define-private (validate-access-rate (rate uint))
  (if (<= rate u50)
      (ok true)
      (err ERR-INVALID-ACCESS-RATE))
)

(define-private (validate-review-threshold (threshold uint))
  (if (and (> threshold u0) (<= threshold u100))
      (ok true)
      (err ERR-INVALID-REVIEW-THRESHOLD))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-dataset-type (type (string-utf8 50)))
  (if (or (is-eq type u"clinical") (is-eq type u"observational") (is-eq type u"interventional"))
      (ok true)
      (err ERR-INVALID-DATASET-TYPE))
)

(define-private (validate-grace-period (period uint))
  (if (<= period u90)
      (ok true)
      (err ERR-INVALID-GRACE-PERIOD))
)

(define-private (validate-location (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-currency (cur (string-utf8 20)))
  (if (or (is-eq cur u"STX") (is-eq cur u"USD") (is-eq cur u"BTC"))
      (ok true)
      (err ERR-INVALID-CURRENCY))
)

(define-private (validate-min-contrib (min uint))
  (if (> min u0)
      (ok true)
      (err ERR-INVALID-MIN-CONTRIB))
)

(define-private (validate-max-access (max uint))
  (if (> max u0)
      (ok true)
      (err ERR-INVALID-MAX-ACCESS))
)

(define-private (validate-anonymization-level (level uint))
  (if (<= level u5)
      (ok true)
      (err ERR-INVALID-ANONYMIZATION-LEVEL))
)

(define-private (validate-data-format (format (string-utf8 50)))
  (if (or (is-eq format u"CSV") (is-eq format u"JSON") (is-eq format u"XML"))
      (ok true)
      (err ERR-INVALID-DATA-FORMAT))
)

(define-private (validate-license (lic (string-utf8 100)))
  (if (and (> (len lic) u0) (<= (len lic) u100))
      (ok true)
      (err ERR-INVALID-LICENSE))
)

(define-private (validate-keywords (kws (list 10 (string-utf8 50))))
  (if (<= (len kws) u10)
      (ok true)
      (err ERR-INVALID-KEYWORDS))
)

(define-private (validate-access-fee (fee uint))
  (if (>= fee u0)
      (ok true)
      (err ERR-INVALID-ACCESS-FEE))
)

(define-private (validate-revenue-split (split uint))
  (if (<= split u100)
      (ok true)
      (err ERR-INVALID-REVENUE-SPLIT))
)

(define-private (validate-expiry (exp uint))
  (if (> exp block-height)
      (ok true)
      (err ERR-INVALID-EXPIRY))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-datasets (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-MAX-DATASETS-EXCEEDED))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-datasets new-max)
    (ok true)
  )
)

(define-public (set-registration-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set registration-fee new-fee)
    (ok true)
  )
)

(define-public (register-dataset
  (dataset-name (string-utf8 100))
  (description (string-utf8 500))
  (ipfs-hash (string-ascii 64))
  (trial-phase (string-utf8 50))
  (condition (string-utf8 100))
  (sample-size uint)
  (start-date uint)
  (end-date uint)
  (protocol (string-utf8 200))
  (max-contributors uint)
  (contrib-amount uint)
  (cycle-duration uint)
  (penalty-rate uint)
  (access-rate uint)
  (review-threshold uint)
  (dataset-type (string-utf8 50))
  (grace-period uint)
  (location (string-utf8 100))
  (currency (string-utf8 20))
  (min-contrib uint)
  (max-access uint)
  (anonymization-level uint)
  (data-format (string-utf8 50))
  (license (string-utf8 100))
  (keywords (list 10 (string-utf8 50)))
  (access-fee uint)
  (revenue-split uint)
  (expiry uint)
)
  (let (
        (next-id (var-get next-dataset-id))
        (current-max (var-get max-datasets))
        (authority (var-get authority-contract))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-DATASETS-EXCEEDED))
    (try! (validate-name dataset-name))
    (try! (validate-description description))
    (try! (validate-ipfs-hash ipfs-hash))
    (try! (validate-trial-phase trial-phase))
    (try! (validate-condition condition))
    (try! (validate-sample-size sample-size))
    (try! (validate-start-date start-date))
    (try! (validate-end-date end-date))
    (try! (validate-protocol protocol))
    (try! (validate-max-contributors max-contributors))
    (try! (validate-contrib-amount contrib-amount))
    (try! (validate-cycle-duration cycle-duration))
    (try! (validate-penalty-rate penalty-rate))
    (try! (validate-access-rate access-rate))
    (try! (validate-review-threshold review-threshold))
    (try! (validate-dataset-type dataset-type))
    (try! (validate-grace-period grace-period))
    (try! (validate-location location))
    (try! (validate-currency currency))
    (try! (validate-min-contrib min-contrib))
    (try! (validate-max-access max-access))
    (try! (validate-anonymization-level anonymization-level))
    (try! (validate-data-format data-format))
    (try! (validate-license license))
    (try! (validate-keywords keywords))
    (try! (validate-access-fee access-fee))
    (try! (validate-revenue-split revenue-split))
    (try! (validate-expiry expiry))
    (asserts! (is-none (map-get? datasets-by-name dataset-name)) (err ERR-DATASET-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get registration-fee) tx-sender authority-recipient))
    )
    (map-set datasets next-id
      {
        name: dataset-name,
        description: description,
        ipfs-hash: ipfs-hash,
        trial-phase: trial-phase,
        condition: condition,
        sample-size: sample-size,
        start-date: start-date,
        end-date: end-date,
        protocol: protocol,
        max-contributors: max-contributors,
        contrib-amount: contrib-amount,
        cycle-duration: cycle-duration,
        penalty-rate: penalty-rate,
        access-rate: access-rate,
        review-threshold: review-threshold,
        timestamp: block-height,
        owner: tx-sender,
        dataset-type: dataset-type,
        grace-period: grace-period,
        location: location,
        currency: currency,
        status: true,
        min-contrib: min-contrib,
        max-access: max-access,
        anonymization-level: anonymization-level,
        data-format: data-format,
        license: license,
        keywords: keywords,
        access-fee: access-fee,
        revenue-split: revenue-split,
        expiry: expiry
      }
    )
    (map-set datasets-by-name dataset-name next-id)
    (var-set next-dataset-id (+ next-id u1))
    (print { event: "dataset-registered", id: next-id })
    (ok next-id)
  )
)

(define-public (update-dataset
  (dataset-id uint)
  (update-name (string-utf8 100))
  (update-description (string-utf8 500))
  (update-ipfs-hash (string-ascii 64))
  (update-reason (string-utf8 200))
)
  (let ((dataset (map-get? datasets dataset-id)))
    (match dataset
      d
        (begin
          (asserts! (is-eq (get owner d) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-name update-name))
          (try! (validate-description update-description))
          (try! (validate-ipfs-hash update-ipfs-hash))
          (let ((existing (map-get? datasets-by-name update-name)))
            (match existing
              existing-id
                (asserts! (is-eq existing-id dataset-id) (err ERR-DATASET-ALREADY-EXISTS))
              (begin true)
            )
          )
          (let ((old-name (get name d)))
            (if (is-eq old-name update-name)
                (ok true)
                (begin
                  (map-delete datasets-by-name old-name)
                  (map-set datasets-by-name update-name dataset-id)
                  (ok true)
                )
            )
          )
          (map-set datasets dataset-id
            {
              name: update-name,
              description: update-description,
              ipfs-hash: update-ipfs-hash,
              trial-phase: (get trial-phase d),
              condition: (get condition d),
              sample-size: (get sample-size d),
              start-date: (get start-date d),
              end-date: (get end-date d),
              protocol: (get protocol d),
              max-contributors: (get max-contributors d),
              contrib-amount: (get contrib-amount d),
              cycle-duration: (get cycle-duration d),
              penalty-rate: (get penalty-rate d),
              access-rate: (get access-rate d),
              review-threshold: (get review-threshold d),
              timestamp: block-height,
              owner: (get owner d),
              dataset-type: (get dataset-type d),
              grace-period: (get grace-period d),
              location: (get location d),
              currency: (get currency d),
              status: (get status d),
              min-contrib: (get min-contrib d),
              max-access: (get max-access d),
              anonymization-level: (get anonymization-level d),
              data-format: (get data-format d),
              license: (get license d),
              keywords: (get keywords d),
              access-fee: (get access-fee d),
              revenue-split: (get revenue-split d),
              expiry: (get expiry d)
            }
          )
          (map-set dataset-updates dataset-id
            {
              update-name: update-name,
              update-description: update-description,
              update-ipfs-hash: update-ipfs-hash,
              update-timestamp: block-height,
              updater: tx-sender,
              update-reason: update-reason
            }
          )
          (print { event: "dataset-updated", id: dataset-id })
          (ok true)
        )
      (err ERR-DATASET-NOT-FOUND)
    )
  )
)

(define-public (get-dataset-count)
  (ok (var-get next-dataset-id))
)

(define-public (check-dataset-existence (name (string-utf8 100)))
  (ok (is-dataset-registered name))
)

(define-public (verify-dataset (dataset-id uint))
  (let ((dataset (map-get? datasets dataset-id)))
    (match dataset
      d
        (begin
          (asserts! (is-eq (get owner d) tx-sender) (err ERR-NOT-AUTHORIZED))
          (map-set datasets dataset-id (merge d { status: true }))
          (ok true)
        )
      (err ERR-DATASET-NOT-FOUND)
    )
  )
)