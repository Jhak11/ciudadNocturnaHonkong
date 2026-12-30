// ── Ventanas procedurales · después de <emissivemap_fragment> ────────
// La luz de la ventana se SUMA a la emisión: no depende de las luces de la escena,
// pero sí la atenúa la niebla (fog_fragment se aplica después) y la comprime el tone mapping.
totalEmissiveRadiance += gFacade.emission + buildingOutline();
if (gFacade.mask > 0.0) totalEmissiveRadiance += gFacade.mask * glassReflection(
    inverseTransformDirection(normal, viewMatrix), inverseTransformDirection(normalize(vViewPosition), viewMatrix));
