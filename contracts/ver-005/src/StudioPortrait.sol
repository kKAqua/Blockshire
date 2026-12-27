// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";

/// Right-facing 1024 x 1024 SVG. The packed data is reproduced by portrait-pack.mjs.
/// No API calls, external SVG references or per-character copies of the atlas.
contract StudioPortrait {
    bytes32 public constant ATLAS = 0xb79a5568da9759ec8e93760f1e19e0a289b0fc2056c173d6f424f5b1764d411a;
    address private first;
    address private second;
    address private wardrobe;
    error InvalidAtlas();
    event Installed(address first, address second);

    constructor() { wardrobe = msg.sender; }

    function ready() external view returns (bool) { return second != address(0); }

    function install(bytes calldata data) external {
        if (msg.sender != wardrobe || first != address(0) || sha256(data) != ATLAS) revert InvalidAtlas();
        first = _store(data[:16384]);
        second = _store(data[16384:]);
        emit Installed(first,second);
    }

    // Initcode copies the trailing STOP + data to runtime bytecode, limited to 24 KiB.
    function _store(bytes calldata data) private returns (address piece) {
        bytes memory init = abi.encodePacked(hex"61",uint16(data.length+1),hex"80600a3d393df300",data);
        assembly ("memory-safe") { piece := create(0, add(init, 32), mload(init)) }
        if (piece.code.length != data.length+1) revert InvalidAtlas();
    }

    function _atlas() private view returns (bytes memory raw) {
        address a=first;
        address b=second;
        if (b==address(0)) revert InvalidAtlas();
        raw = new bytes(16384+b.code.length-1);
        assembly ("memory-safe") {
            extcodecopy(a,add(raw,32),1,16384)
            extcodecopy(b,add(raw,16416),1,sub(extcodesize(b),1))
        }
    }

    struct Drawing {
        uint256[512] heads;
        uint256[1120] links;
        uint256[38] edge;
        uint256 size;
        uint256 rig;
        uint256 dye;
        uint256 iris;
    }

    // The only data accepted is the pinned artifact. Header, offsets and spans
    // are big endian and verified during the independent Studio build.
    function _u16(bytes memory raw, uint256 p) private pure returns (uint256 v) {
        assembly ("memory-safe") { v := shr(240, mload(add(add(raw,32),p))) }
    }
    function _rgb(bytes memory raw,uint256 p) private pure returns (uint256 v) {
        assembly ("memory-safe") { v := and(0xffffff,mload(add(add(raw,3),p))) }
    }

    function image(uint256 rig,uint8 outfit,uint8 hat,uint8 hair,uint24 dye,uint8 iris)
        external view returns (string memory)
    {
        require(rig < 13 && outfit <= 11 && hat <= 5);
        require(rig == 10 ? hair == 0 && iris == 0 && dye == 0 : hair > 0 && hair <= 11 && iris > 0 && iris <= 8);
        bytes memory raw = _atlas();
        uint256[1120] memory pixels;
        uint256 row = _u16(raw,2) + (rig*11+(hair==0 ? 0 : hair-1))*16;
        uint256 options = _u16(raw,4)+uint256(outfit)*6+hat;
        uint256 offsets = _u16(raw,6);
        unchecked {
            for(uint256 i; i<16; ++i) {
                uint256 layer = uint8(raw[row+i]);
                if (layer==0) break;
                if (layer>=192) layer=uint8(raw[options+(layer-192)*72]);
                if (layer==0) continue;
                uint256 pos=offsets+2*layer;
                uint256 end=_u16(raw,pos+2);
                for(uint256 p=_u16(raw,pos);p<end;p+=3) {
                    uint256 span=_rgb(raw,p);
                    uint256 start=span>>13;
                    uint256 last=start+((span>>9)&15);
                    for(uint256 j=start;j<=last;++j) pixels[j]=span&511;
                }
            }
        }
        Drawing memory d;
        d.rig=rig; d.dye=dye; d.iris=iris;
        _index(d,pixels);
        return string.concat("data:image/svg+xml;base64,", Base64.encode(_svg(d,raw)));
    }

    function _boundary(bytes memory raw,uint256 dye) private pure returns (bool) {
        uint256 lo;
        uint256 hi=_u16(raw,14);
        uint256 start=_u16(raw,12);
        while (lo<hi) {
            uint256 m=(lo+hi)>>1;
            uint256 v=_rgb(raw,start+3*m);
            if (v==dye) return true;
            if (v<dye) lo=m+1;
            else hi=m;
        }
        return false;
    }

    function _swatch(Drawing memory d,bytes memory raw,uint256 c) private pure returns (uint256) {
        uint256 colors=_u16(raw,10);
        if(c==0) return _rgb(raw,colors+3*d.rig);
        if(c<384) return _rgb(raw,_u16(raw,0)+3*c);
        if(c<400) return _rgb(raw,colors+39+3*((c-384)*8+d.iris-1));
        uint256 p=colors+444+(c-400)*34;
        uint256 dye=d.dye;
        unchecked {
            for(uint256 i; i<7; ++i) {
                if (_rgb(raw,colors+423+i*3)==dye) return _rgb(raw,p+13+i*3);
            }
            uint256 light=30*(dye>>16)+59*((dye>>8)&255)+11*(dye&255);
            uint256 low=100*uint256(uint8(raw[p]));
            uint256 band=light<low || (light==low && _boundary(raw,dye)) ? 0 :
                light>18300 || (light==18300 && _boundary(raw,dye)) ? 2 : 1;
            uint256 at=p+1+4*band;
            uint256 k=uint8(raw[at]);
            uint256 target=_rgb(raw,at+1);
            uint256 value;
            for(uint256 shift;shift<24;shift+=8) {
                uint256 mix=((dye>>shift)&255)*(100-k)+((target>>shift)&255)*k;
                value|=((mix+50)/100)<<shift;
            }
            return value;
        }
    }

    function _index(Drawing memory d, uint256[1120] memory pixels) private pure {
        uint256 first = 35;
        for (uint256 y = 35; y != 0;) {
            --y;
            uint256 x = 32;
            while (x != 0) {
                uint256 end = x;
                --x; uint256 c = pixels[y * 32 + x];
                if (c == 0) continue;
                while (x != 0 && pixels[y * 32 + x - 1] == c) --x;
                uint256 start = y * 32 + x;
                d.links[start] = (d.heads[c] << 8) | end;
                d.heads[c] = start + 1;
                first = y;
            }
        }
        d.size = first < 5 ? 37 - first : 32;
        for (uint256 i; i <= d.size; ++i) d.edge[i] = (2048 * i + d.size) / (2 * d.size);
    }

    function _svg(Drawing memory d, bytes memory raw) private pure returns (bytes memory) {
        // At most 1120 runs of <= 26 bytes and 511 path wrappers of <= 28 bytes.
        bytes memory out = new bytes(45056);
        uint256 p = _add(out, 0, '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" shape-rendering="crispEdges"><rect width="1024" height="1024" fill="#');
        p = _color(out, p, _swatch(d,raw,0));
        p = _add(out, p, '"/>');
        for (uint256 c = 1; c < 512; ++c) {
            uint256 node = d.heads[c];
            if (node == 0) continue;
            p = _add(out, p, '<path fill="#');
            p = _color(out, p, _swatch(d,raw,c));
            p = _add(out, p, '" d="');
            while (node != 0) {
                uint256 start = node - 1;
                uint256 link = d.links[start];
                p = _run(d, out, p, start, link & 255);
                node = link >> 8;
            }
            p = _add(out, p, '"/>');
        }
        p = _add(out, p, '</svg>');
        assembly ("memory-safe") { mstore(out, p) }
        return out;
    }

    function _run(Drawing memory d, bytes memory out, uint256 p, uint256 start, uint256 end)
        private pure returns (uint256)
    {
        uint256 row = start / 32 + d.size;
        if (row < 35) return p;
        row -= 35;
        uint256 left = (d.size - 32) / 2;
        uint256 x = d.edge[left + (start & 31)];
        out[p++] = "M";
        p = _number(out, p, x);
        out[p++] = " ";
        p = _number(out, p, d.edge[row]);
        out[p++] = "H";
        p = _number(out, p, d.edge[left + end]);
        out[p++] = "V";
        p = _number(out, p, d.edge[row + 1]);
        out[p++] = "H";
        p = _number(out, p, x);
        out[p++] = "Z";
        return p;
    }

    function _number(bytes memory out, uint256 p, uint256 value) private pure returns (uint256) {
        uint256 end = p + (value < 10 ? 1 : value < 100 ? 2 : value < 1000 ? 3 : 4);
        uint256 i = end;
        do {
            out[--i] = bytes1(uint8(48 + value % 10));
            value /= 10;
        } while (value != 0);
        return end;
    }

    function _color(bytes memory out, uint256 p, uint256 rgb) private pure returns (uint256) {
        bytes16 digits = "0123456789abcdef";
        for (uint256 i; i < 3; ++i) {
            uint8 b = uint8(rgb >> (16-8*i));
            out[p++] = digits[b >> 4];
            out[p++] = digits[b & 15];
        }
        return p;
    }

    function _add(bytes memory out, uint256 p, bytes memory text) private pure returns (uint256) {
        require(p + text.length <= out.length, "svg length");
        assembly ("memory-safe") { mcopy(add(add(out, 32), p), add(text, 32), mload(text)) }
        return p + text.length;
    }
}
