"""M20 이슈 #171(1-1 3D 자산) 모델 노드 검사.

계약 (모델은 이 계약을 따른다)
- frontend/public/models/bag.glb 의 노드에 item_bag_0..N-1 이 있고 N = GO_BAG_ITEMS 길이(번호 = 목록 순서).
- frontend/public/models/shelf.glb 의 노드에 item_stock_0..N-1 이 있고 N = STOCK_ITEMS 길이.
- 목록 길이(frontend/src/entities/guide/model/kit.ts)가 바뀌면 이 테스트가 실패한다. 모델은 tools/kit-models/ 로 다시 만든다.

수동: tools/kit-models/README.md 대로 Blender에서 다시 만든 모델의 노드 이름이 같은지.
"""

import json
import re
import struct
from pathlib import Path

import pytest

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
MODELS = FRONTEND / "public" / "models"
KIT_TS = FRONTEND / "src" / "entities" / "guide" / "model" / "kit.ts"
GLB_MAGIC = b"glTF"
JSON_CHUNK = 0x4E4F534A  # 첫 청크 종류 "JSON"(little-endian)
# (모델 파일, kit.ts 목록 이름, 노드 이름 접두사)
CASES = [("bag.glb", "GO_BAG_ITEMS", "item_bag_"), ("shelf.glb", "STOCK_ITEMS", "item_stock_")]


def _glb_node_names(path: Path) -> list[str]:
    data = path.read_bytes()
    assert data[:4] == GLB_MAGIC, f"GLB 아님: {path.name}"
    # 머리 12바이트 뒤 첫 청크: 길이(4)·종류(4)·JSON
    length, kind = struct.unpack_from("<II", data, 12)
    assert kind == JSON_CHUNK
    gltf = json.loads(data[20:20 + length])
    return [n.get("name", "") for n in gltf.get("nodes", [])]


def _kit_list_length(name: str) -> int:
    text = KIT_TS.read_text(encoding="utf-8")
    m = re.search(rf"export const {name}\b[^=]*=\s*\[(.*?)\n\];", text, re.S)
    assert m, f"kit.ts 에 {name} 없음"
    return len(re.findall(r'\bid:\s*"', m.group(1)))


@pytest.mark.parametrize("glb, list_name, prefix", CASES)
def test_model_items_match_kit_list(glb: str, list_name: str, prefix: str) -> None:
    items = sorted(n for n in _glb_node_names(MODELS / glb) if n.startswith(prefix))
    n = _kit_list_length(list_name)
    assert n > 0
    assert items == sorted(f"{prefix}{i}" for i in range(n))
