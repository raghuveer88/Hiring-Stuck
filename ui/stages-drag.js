// Dragging a stage tile on the Settings screen to a new place in the hiring path.
// The ↑ ↓ buttons do the same by keyboard (ui/settings-actions.js).
// Browser only; installed by ui/settings-actions.js.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  // env: { app, state, tiles (ns.uiStages), findBy(attr, value, extra), apply(change), placeText(draft, key) }
  function install(env) {
    var dragKey = null;

    // The tile a drop lands on, and whether it goes below it (after), or null.
    function dropSpot(target, event) {
      var flow = target && target.closest ? target.closest('.stage-flow') : null;
      if (!flow) return null;
      var over = target.closest('.stage-tile');
      var boxes = Array.prototype.map.call(flow.querySelectorAll('.stage-tile'), function (tile) {
        var r = tile.getBoundingClientRect();
        return { key: tile.getAttribute('data-stage'), top: r.top, height: r.height };
      });
      var at = env.tiles.dropAt(boxes, event.clientY, over ? over.getAttribute('data-stage') : null);
      return at && { tile: env.findBy('data-stage', at.key, '.stage-tile'), key: at.key, after: at.after };
    }

    function clearDropMarks(alsoDragging) {
      env.app.querySelectorAll('.drop-before, .drop-after' + (alsoDragging ? ', .is-dragging' : '')).forEach(function (el) {
        el.classList.remove('drop-before', 'drop-after', 'is-dragging');
      });
    }

    function onDragStart(target, event) {
      var tile = target && target.closest ? target.closest('.stage-tile') : null;
      if (!tile || target.closest('input, select, textarea, button')) return;
      dragKey = tile.getAttribute('data-stage');
      tile.classList.add('is-dragging');
      var data = event && event.dataTransfer;
      if (!data) return;
      data.effectAllowed = 'move';
      data.setData('text/plain', env.tiles.stageName(env.state.draft, dragKey)); // Firefox starts a drag only with data set
      if (data.setDragImage) data.setDragImage(tile, 24, 24);
    }

    function onDragOver(target, event) {
      if (!dragKey) return;
      clearDropMarks(false);
      var spot = dropSpot(target, event);
      if (!spot || spot.key === dragKey) return;
      spot.tile.classList.add(spot.after ? 'drop-after' : 'drop-before');
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    }

    function onDrop(target, event) {
      if (!dragKey) return;
      var key = dragKey;
      var spot = dropSpot(target, event);
      dragKey = null;
      clearDropMarks(true);
      if (!spot || spot.key === key) return;
      var draft = env.tiles.moveStageTo(env.state.draft, key, env.tiles.dropPosition(env.state.draft, key, spot.key, spot.after));
      env.apply({ draft: draft, say: env.placeText(draft, key) });
    }

    function onDragEnd() { dragKey = null; clearDropMarks(true); }

    return { onDragStart: onDragStart, onDragOver: onDragOver, onDrop: onDrop, onDragEnd: onDragEnd };
  }

  return { uiStagesDrag: { install: install } };
});
