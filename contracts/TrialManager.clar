(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-REWARD-AMOUNT u101)
(define-constant ERR-INVALID-MILESTONE-COUNT u102)
(define-constant ERR-INVALID-DURATION u103)
(define-constant ERR-TRIAL-ALREADY-EXISTS u104)
(define-constant ERR-TRIAL-NOT-FOUND u105)
(define-constant ERR-INVALID-TIMESTAMP u106)
(define-constant ERR-PATIENT-NOT-REGISTERED u107)
(define-constant ERR-MAX-TRIALS-EXCEEDED u108)
(define-constant ERR-INVALID-UPDATE-PARAM u109)
(define-constant ERR-INVALID-ESCROW u110)
(define-constant ERR-ALREADY-ENROLLED u111)
(define-constant ERR-INVALID-MILESTONE u112)

(define-data-var next-trial-id uint u0)
(define-data-var max-trials uint u1000)
(define-data-var creation-fee uint u1000)
(define-data-var escrow-contract (optional principal) none)

(define-map trials
  { trial-id: uint }
  {
    title: (string-utf8 100),
    reward-amount: uint,
    milestones: (list 10 uint),
    duration: uint,
    creator: principal,
    timestamp: uint,
    active: bool,
    patient-count: uint
  })

(define-map trial-patients
  { trial-id: uint, patient: principal }
  { enrolled: bool })

(define-map trial-updates
  { trial-id: uint }
  {
    update-title: (string-utf8 100),
    update-reward-amount: uint,
    update-timestamp: uint,
    updater: principal
  })

(define-read-only (get-trial (trial-id uint))
  (map-get? trials { trial-id: trial-id }))

(define-read-only (get-trial-updates (trial-id uint))
  (map-get? trial-updates { trial-id: trial-id }))

(define-read-only (is-patient-enrolled (trial-id uint) (patient principal))
  (default-to { enrolled: false } (map-get? trial-patients { trial-id: trial-id, patient: patient })))

(define-private (validate-title (title (string-utf8 100)))
  (if (and (> (len title) u0) (<= (len title) u100))
      (ok true)
      (err ERR-INVALID-UPDATE-PARAM)))

(define-private (validate-reward-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR-INVALID-REWARD-AMOUNT)))

(define-private (validate-milestone-count (milestones (list 10 uint)))
  (if (> (len milestones) u0)
      (ok true)
      (err ERR-INVALID-MILESTONE-COUNT)))

(define-private (validate-duration (duration uint))
  (if (> duration u0)
      (ok true)
      (err ERR-INVALID-DURATION)))

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP)))

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED)))

(define-public (set-escrow-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get escrow-contract)) (err ERR-INVALID-ESCROW))
    (var-set escrow-contract (some contract-principal))
    (ok true)))

(define-public (create-trial
  (title (string-utf8 100))
  (reward-amount uint)
  (milestones (list 10 uint))
  (duration uint))
  (let
    (
      (trial-id (var-get next-trial-id))
      (current-max (var-get max-trials))
      (escrow (var-get escrow-contract))
    )
    (asserts! (< trial-id current-max) (err ERR-MAX-TRIALS-EXCEEDED))
    (try! (validate-title title))
    (try! (validate-reward-amount reward-amount))
    (try! (validate-milestone-count milestones))
    (try! (validate-duration duration))
    (asserts! (is-some escrow) (err ERR-INVALID-ESCROW))
    (try! (stx-transfer? (var-get creation-fee) tx-sender (unwrap! escrow (err ERR-INVALID-ESCROW))))
    (map-set trials
      { trial-id: trial-id }
      {
        title: title,
        reward-amount: reward-amount,
        milestones: milestones,
        duration: duration,
        creator: tx-sender,
        timestamp: block-height,
        active: true,
        patient-count: u0
      })
    (var-set next-trial-id (+ trial-id u1))
    (print { event: "trial-created", id: trial-id })
    (ok trial-id)))

(define-public (enroll-patient (trial-id uint) (patient principal))
  (let
    (
      (trial (unwrap! (map-get? trials { trial-id: trial-id }) (err ERR-TRIAL-NOT-FOUND)))
    )
    (asserts! (get active trial) (err ERR-TRIAL-NOT-FOUND))
    (asserts! (is-some (contract-call? .PatientRegistry verify-patient patient)) (err ERR-PATIENT-NOT-REGISTERED))
    (asserts! (not (get enrolled (is-patient-enrolled trial-id patient))) (err ERR-ALREADY-ENROLLED))
    (map-set trial-patients
      { trial-id: trial-id, patient: patient }
      { enrolled: true })
    (map-set trials
      { trial-id: trial-id }
      {
        title: (get title trial),
        reward-amount: (get reward-amount trial),
        milestones: (get milestones trial),
        duration: (get duration trial),
        creator: (get creator trial),
        timestamp: (get timestamp trial),
        active: true,
        patient-count: (+ (get patient-count trial) u1)
      })
    (print { event: "patient-enrolled", trial-id: trial-id, patient: patient })
    (ok true)))

(define-public (update-trial
  (trial-id uint)
  (update-title (string-utf8 100))
  (update-reward-amount uint))
  (let
    (
      (trial (unwrap! (map-get? trials { trial-id: trial-id }) (err ERR-TRIAL-NOT-FOUND)))
    )
    (asserts! (is-eq (get creator trial) tx-sender) (err ERR-NOT-AUTHORIZED))
    (try! (validate-title update-title))
    (try! (validate-reward-amount update-reward-amount))
    (try! (validate-timestamp block-height))
    (map-set trials
      { trial-id: trial-id }
      {
        title: update-title,
        reward-amount: update-reward-amount,
        milestones: (get milestones trial),
        duration: (get duration trial),
        creator: (get creator trial),
        timestamp: block-height,
        active: (get active trial),
        patient-count: (get patient-count trial)
      })
    (map-set trial-updates
      { trial-id: trial-id }
      {
        update-title: update-title,
        update-reward-amount: update-reward-amount,
        update-timestamp: block-height,
        updater: tx-sender
      })
    (print { event: "trial-updated", id: trial-id })
    (ok true)))

(define-public (get-trial-count)
  (ok (var-get next-trial-id)))