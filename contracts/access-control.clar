(define-trait trait-access-control
  (
    (request-access (uint uint (string-ascii 20) (buff 32)) (response uint uint))
    (revoke-access (uint principal) (response bool uint))
    (check-access (uint principal) (response bool uint))
  )
)

(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-INVALID-DATASET-ID (err u101))
(define-constant ERR-INVALID-DURATION (err u102))
(define-constant ERR-INSUFFICIENT-FUNDS (err u103))
(define-constant ERR-ACCESS-ALREADY-GRANTED (err u104))
(define-constant ERR-ACCESS-NOT-FOUND (err u105))
(define-constant ERR-ACCESS-EXPIRED (err u106))
(define-constant ERR-INVALID-FEE (err u107))
(define-constant ERR-REVOCATION-NOT-AUTHORIZED (err u108))
(define-constant ERR-ZK-PROOF-INVALID (err u109))
(define-constant ERR-ROLE-NOT-RECOGNIZED (err u110))
(define-constant ERR-MAX-GRANTS-EXCEEDED (err u111))
(define-constant ERR-INVALID-PROOF-HASH (err u112))
(define-constant ERR-AUDIT-LOG-FULL (err u113))

(define-data-var admin principal tx-sender)
(define-data-var max-grants-per-dataset uint u1000)
(define-data-var base-fee uint u1000)
(define-data-var zk-oracle principal tx-sender)
(define-data-var audit-enabled bool true)

(define-map access-grants 
    {dataset-id: uint, user: principal} 
    {expiry: uint, granted: bool, role: (string-ascii 20), proof-hash: (buff 32)}
)

(define-map user-grants-count 
    {user: principal, dataset-id: uint} 
    uint
)

(define-map audit-logs 
    {log-id: uint} 
    {action: (string-ascii 20), dataset-id: uint, user: principal, timestamp: uint, details: (buff 64)}
)

(define-data-var next-log-id uint u0)

(define-read-only (get-admin) (var-get admin))
(define-read-only (get-max-grants-per-dataset) (var-get max-grants-per-dataset))
(define-read-only (get-base-fee) (var-get base-fee))
(define-read-only (is-audit-enabled) (var-get audit-enabled))
(define-read-only (get-zk-oracle) (var-get zk-oracle))

(define-read-only (get-access-grant (dataset-id uint) (user principal))
    (map-get? access-grants {dataset-id: dataset-id, user: user})
)

(define-read-only (get-user-grants-count (user principal) (dataset-id uint))
    (default-to u0 (map-get? user-grants-count {user: user, dataset-id: dataset-id}))
)

(define-read-only (get-audit-log (log-id uint))
    (map-get? audit-logs {log-id: log-id})
)

(define-read-only (check-access (dataset-id uint) (user principal))
    (match (map-get? access-grants {dataset-id: dataset-id, user: user})
        grant 
            (if (<= (get expiry grant) block-height)
                (begin 
                    (map-delete access-grants {dataset-id: dataset-id, user: user})
                    (ok false)
                )
                (ok (get granted grant))
            )
        (ok false)
    )
)

(define-read-only (check-access-with-role (dataset-id uint) (user principal) (required-role (string-ascii 20)))
    (match (map-get? access-grants {dataset-id: dataset-id, user: user})
        grant 
            (if (and (<= (get expiry grant) block-height) (get granted grant))
                (begin 
                    (map-delete access-grants {dataset-id: dataset-id, user: user})
                    (ok false)
                )
                (if (is-eq (get role grant) required-role)
                    (ok true)
                    (ok false)
                )
            )
        (ok false)
    )
)

(define-private (validate-dataset-id (id uint))
    (if (> id u0) (ok true) ERR-INVALID-DATASET-ID)
)

(define-private (validate-duration (duration uint))
    (if (and (> duration u0) (<= duration u525600)) (ok true) ERR-INVALID-DURATION)
)

(define-private (validate-fee (fee uint))
    (if (>= fee (var-get base-fee)) (ok true) ERR-INVALID-FEE)
)

(define-private (validate-role (role (string-ascii 20)))
    (if (or (is-eq role "researcher") (is-eq role "auditor") (is-eq role "admin")) 
        (ok true) 
        ERR-ROLE-NOT-RECOGNIZED
    )
)

(define-private (validate-zk-proof (proof-hash (buff 32)))
    (if (is-eq (len proof-hash) u32) (ok true) ERR-INVALID-PROOF-HASH)
)

(define-private (log-audit (action (string-ascii 20)) (dataset-id uint) (user principal) (details (buff 64)))
    (if (var-get audit-enabled)
        (let (
                (next-id (var-get next-log-id))
                (current-max u10000)
            )
            (if (>= next-id current-max)
                ERR-AUDIT-LOG-FULL
                (begin
                    (map-set audit-logs {log-id: next-id}
                        {
                            action: action,
                            dataset-id: dataset-id,
                            user: user,
                            timestamp: block-height,
                            details: details
                        }
                    )
                    (var-set next-log-id (+ next-id u1))
                    (ok true)
                )
            )
        )
        (ok true)
    )
)

(define-public (request-access (dataset-id uint) (duration uint) (role (string-ascii 20)) (proof-hash (buff 32)))
    (let (
            (caller tx-sender)
            (current-count (get-user-grants-count caller dataset-id))
            (max-grants (var-get max-grants-per-dataset))
            (fee (+ (var-get base-fee) (* u100 current-count)))
        )
        (try! (validate-dataset-id dataset-id))
        (try! (validate-duration duration))
        (try! (validate-role role))
        (try! (validate-zk-proof proof-hash))
        (asserts! (< current-count max-grants) ERR-MAX-GRANTS-EXCEEDED)
        (asserts! (contract-call? .dctdh-token transfer fee tx-sender (as-contract tx-sender)) ERR-INSUFFICIENT-FUNDS)
        (asserts! (is-none (map-get? access-grants {dataset-id: dataset-id, user: caller})) ERR-ACCESS-ALREADY-GRANTED)
        (let (
                (expiry (+ block-height duration))
                (grant-details {
                    expiry: expiry,
                    granted: true,
                    role: role,
                    proof-hash: proof-hash
                })
            )
            (map-insert access-grants {dataset-id: dataset-id, user: caller} grant-details)
            (map-set user-grants-count {user: caller, dataset-id: dataset-id} (+ current-count u1))
            (try! (log-audit "grant" dataset-id caller (sha256 proof-hash)))
            (print {event: "access-granted", dataset: dataset-id, user: caller, expiry: expiry})
            (ok expiry)
        )
    )
)

(define-public (revoke-access (dataset-id uint) (user principal))
    (asserts! (or (is-eq tx-sender (var-get admin)) (is-eq tx-sender user)) ERR-REVOCATION-NOT-AUTHORIZED)
    (match (map-get? access-grants {dataset-id: dataset-id, user: user})
        grant 
            (begin
                (map-delete access-grants {dataset-id: dataset-id, user: user})
                (let (
                        (current-count (get-user-grants-count user dataset-id))
                    )
                    (map-set user-grants-count {user: user, dataset-id: dataset-id} (- current-count u1))
                )
                (try! (log-audit "revoke" dataset-id user 0x))
                (print {event: "access-revoked", dataset: dataset-id, user: user})
                (ok true)
            )
        ERR-ACCESS-NOT-FOUND
    )
)

(define-public (verify-zk-proof (dataset-id uint) (user principal) (proof (buff 64)))
    (asserts! (is-eq tx-sender (var-get zk-oracle)) ERR-NOT-AUTHORIZED)
    (match (map-get? access-grants {dataset-id: dataset-id, user: user})
        grant 
            (if (is-eq (get proof-hash grant) (sha256 proof))
                (begin
                    (try! (log-audit "verify" dataset-id user proof))
                    (ok true)
                )
                ERR-ZK-PROOF-INVALID
            )
        ERR-ACCESS-NOT-FOUND
    )
)

(define-public (set-admin (new-admin principal))
    (asserts! (is-eq tx-sender (var-get admin)) ERR-NOT-AUTHORIZED)
    (var-set admin new-admin)
    (ok true)
)

(define-public (set-max-grants-per-dataset (new-max uint))
    (asserts! (is-eq tx-sender (var-get admin)) ERR-NOT-AUTHORIZED)
    (asserts! (> new-max u0) ERR-INVALID-DATASET-ID)
    (var-set max-grants-per-dataset new-max)
    (ok true)
)

(define-public (set-base-fee (new-fee uint))
    (asserts! (is-eq tx-sender (var-get admin)) ERR-NOT-AUTHORIZED)
    (try! (validate-fee new-fee))
    (var-set base-fee new-fee)
    (ok true)
)

(define-public (set-zk-oracle (new-oracle principal))
    (asserts! (is-eq tx-sender (var-get admin)) ERR-NOT-AUTHORIZED)
    (var-set zk-oracle new-oracle)
    (ok true)
)

(define-public (toggle-audit (enabled bool))
    (asserts! (is-eq tx-sender (var-get admin)) ERR-NOT-AUTHORIZED)
    (var-set audit-enabled enabled)
    (ok true)
)

(define-public (batch-revoke (dataset-id uint) (users (list 200 principal)))
    (asserts! (is-eq tx-sender (var-get admin)) ERR-NOT-AUTHORIZED)
    (fold revoke-batch users (ok u0))
    (ok true)
)

(define-private (revoke-batch (user principal) (prior (response uint uint)))
    (match prior
        ok-val 
            (match (map-get? access-grants {dataset-id: dataset-id, user: user})
                grant 
                    (begin
                        (map-delete access-grants {dataset-id: dataset-id, user: user})
                        (try! (log-audit "batch-revoke" dataset-id user 0x))
                        (ok (+ ok-val u1))
                    )
                (ok ok-val)
            )
        err-val err-val
    )
)