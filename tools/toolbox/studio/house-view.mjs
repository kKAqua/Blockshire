const tool=(id,title,glyph)=>'<button class="metal" type="button" id="'+id+'" title="'+title+'" aria-label="'+title+'"><span data-icon="'+glyph+'"></span></button>'
export const view=`
<section class="frame hPreview" aria-label="House composition">
  <div class="hStrip"><div class="hMeta"><span>Genesis</span><i></i><span id="hToken"></span></div><span id="hState"></span></div>
  <div class="hStage">
    <canvas id="hCanvas" tabindex="0" width="768" height="768" aria-label="NFT artwork. Drag the selected layer or use the arrow keys to move it."></canvas>
    <img id="hOriginal" hidden alt="Current finalized image">
    <i id="hGrid" hidden aria-hidden="true"></i>
    <span id="hLoading" role="status">Loading artwork…</span>
  </div>
  <div class="hBar">
    <button class="metal" id="hGuide" aria-pressed="false" title="Toggle guides">Grid</button>
    <button class="metal" id="hCompare" aria-pressed="false" title="Compare with the latest finalized NFT"><span data-icon="compare"></span>Compare</button>
    <span>768 × 768</span>
    <button class="metal" id="hPng" title="Export current composition as PNG" aria-label="Export PNG"><span data-icon="download"></span>PNG</button>
  </div>
  <div class="hHouses" id="hHouses" role="group" aria-label="Genesis house designs"></div>
</section>
<section class="frame hDesign" aria-label="House design">
  <div class="hTabs" role="group" aria-label="House controls">
    <button class="metal" id="hCompose" aria-pressed="true"><span data-icon="compare"></span>Composition</button>
    <button class="metal" id="hAttributes" aria-pressed="false"><span data-icon="spark"></span>Attributes</button>
  </div>
  <div class="hInputs">
    <label>Name<input id="hName" maxlength="48" autocomplete="off"></label>
    <label>Local name<input id="hZh" maxlength="48" lang="zh" autocomplete="off"></label>
  </div>
  <section id="hLayout">
    <div class="hLine"><h2>Layers</h2><button class="metal" id="hAdd"><span data-icon="plus"></span>Add layer</button></div>
    <div id="hLayers" role="group" aria-label="Artwork layers"></div>
    <input id="hFile" type="file" accept="image/webp,image/png" hidden>
    <div class="hTools">
      <button id="hSwap" class="metal">Replace</button>
      <button id="hUp" class="metal" title="Move forward" aria-label="Move forward">↑</button>
      <button id="hDown" class="metal" title="Move backward" aria-label="Move backward">↓</button>
      <button id="hFlip" class="metal" aria-pressed="false">Mirror</button>
      <button id="hRemove" class="metal">Remove</button>
    </div>
    <div class="hSliders">
      <label for="hZoom">Scale</label><input type="range" min="5" max="400" value="100" id="hZoom"><output for="hZoom" id="hZoomN"></output>
      <label for="hOpacity">Opacity</label><input type="range" min="0" max="100" value="100" id="hOpacity"><output for="hOpacity" id="hOpacityN"></output>
    </div>
    <div class="hCoords">
      <label>X <input type="number" min="-768" max="768" id="hX"></label>
      <label>Y <input type="number" min="-768" max="768" id="hY"></label>
      <select id="hFit" aria-label="Layer fitting"><option value="contain">Fit</option><option value="cover">Fill</option></select>
      ${tool('hReset','Reset selected layer','reset')}
    </div>
    <div class="hLine hBg">
      <label for="hColor">Backdrop</label><div id="hColors"></div>
      <label class="hSwatch" title="Choose background"><input type="color" id="hColor" aria-label="Custom backdrop"><output id="hHex"></output></label>
    </div>
    <p class="hTip">Drag the artwork to move a layer. Add a transparent PNG or WebP to reuse that layer in Editor.</p>
  </section>
  <section id="hFacts" hidden>
    <label>Description<textarea id="hDesc" rows="2" maxlength="500"></textarea></label>
    <div class="hInputs hCounts">
      <label>Rooms<input id="hRooms" type="number" min="1" step="1"></label>
      <label>Floors<input id="hFloors" type="number" min="1" step="1"></label>
    </div>
    <div class="hLine"><h2>Design traits</h2><button class="metal" id="hTrait"><span data-icon="plus"></span>Add trait</button></div>
    <div id="hTraits"></div>
    <p class="hTip" id="hBase"></p>
    <p class="hTip">Rooms and floors describe this NFT. Build and connect playable rooms in Editor.</p>
  </section>
  <section class="hEffects">
    <div class="hLine"><h2><span data-icon="spark"></span>Talent</h2><a id="hAdmin" target="_blank" rel="noopener">Dashboard ↗</a></div>
    <dl id="hBonuses"></dl>
    <span id="hSource"></span>
  </section>
  <footer class="hFoot">
    <p id="hMessage" role="status"></p>
    <div class="hButtons">
      <button class="metal" id="hUndo" title="Undo" aria-label="Undo">↶</button><button class="metal" id="hRedo" title="Redo" aria-label="Redo">↷</button>
      <button class="metal" id="hSave">Save draft</button>
      <button class="metal gold" id="hFinalize"><span data-icon="check"></span>Finalize</button>
    </div>
  </footer>
</section>
`
export const dialogBody=`<div class="dialogTop"><h2 id="hConfirmTitle"></h2><button class="close" aria-label="Cancel" data-icon="close"></button></div>
<div class="revisionPair"><figure><img id="hBefore" alt="Current"><figcaption>Current</figcaption></figure>
<figure><img id="hAfter" alt="Proposed"><figcaption id="hNext"></figcaption></figure></div>
<p class="artNotice">The NFT image, source layers and traits will update in this browser. Scene layouts and Dashboard talents stay unchanged.</p>
<div class="dialogFoot"><button class="metal" id="hCancel">Cancel</button><button class="metal gold" id="hCommit">Finalize</button></div>`
