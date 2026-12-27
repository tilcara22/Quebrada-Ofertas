# Security Specification — Quebrada Ofertas

## 1. Data Invariants
1. **Zero Public Contact Info**: `comercios` and `ofertas` contain no phone numbers, WhatsApp links, or email addresses. Private admin notes live exclusively in `comercios_admin/{comercioId}` (admin-only).
2. **Commercial Self-Elevation Ban**: A merchant can edit physical metadata (`nombre`, `slug`, `localidad`, `barrio`, `direccion_referencia`, `rubro_principal`) of their own shop, never `plan`, `estado_comercial`, `suscripcion_vence_en`, `cupo_ofertas_activas`, or `cupo_destacadas`.
3. **Strict Public Visibility**: Unauthenticated visitors can only list/read `comercios` where `estado_comercial == 'activo'` and `ofertas` where `estado == 'activa' && moderacion_estado == 'aprobada' && comercio_estado == 'activo'`.
4. **Price & Date Integrity**: `precio_actual > 0`, `precio_anterior > precio_actual` (if provided), and `fecha_fin > fecha_inicio`.
5. **Quota & Feature Guards**: Non-admins cannot create/activate an offer on a non-active shop or mark `es_destacada: true` when their shop's `cupo_destacadas == 0`.
6. **Verified Admin Gate**: Admin privileges require `request.auth.token.email_verified == true` and either the bootstrapped verified admin email or membership in `/admins/{uid}`.

## 2. Dirty Dozen Attack Payloads (All Expected: `PERMISSION_DENIED`)
1. Unauthenticated write to `configuracion/global`.
2. Merchant creating `roles/{uid}` with `rol: "admin"`.
3. Unverified email spoofing the admin email reading `comercios_admin/{id}`.
4. Merchant updating own `comercios/{id}` with `plan: "quebrada_pro"`.
5. Merchant updating own `comercios/{id}` with `estado_comercial: "activo"` while suspended.
6. Merchant creating `comercios/{id}` with `cupo_ofertas_activas: 999`.
7. Merchant updating `comercios/{id}` with ghost field `isVerified: true`.
8. Merchant creating `ofertas/{id}` referencing another user's `comercio_id`.
9. Merchant creating `ofertas/{id}` with fake discount (`precio_anterior: 500`, `precio_actual: 1200`).
10. Merchant updating `ofertas/{id}` to override `moderacion_estado: "aprobada"` after admin hid it.
11. Unauthenticated `list` query on `ofertas` without `estado == 'activa'` / `moderacion_estado == 'aprobada'` / `comercio_estado == 'activo'`.
12. Creating `ofertas/{id}` with a 2KB poisoned document ID or oversized `imagen_url` > 75000 chars.
