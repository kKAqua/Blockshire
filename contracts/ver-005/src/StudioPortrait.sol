// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";

import {DesignCatalog} from "./DesignCatalog.sol";

interface IPortraitCatalog {
    function catalog() external view returns (DesignCatalog);
}

/// Right-facing 1024 x 1024 SVG. The packed data is reproduced by portrait-pack.mjs.
/// No API calls, external SVG references or per-character copies of the atlas.
contract StudioPortrait {
    bytes32 public constant ATLAS = 0xcff4e0a6faa70cd49c18783505d94899cadfe4865a44e522af825ef76cebdb97;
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
        // 304..383 are reserved in portrait-pack for the five editable layers.
        uint256[80] inks;
        bytes[6] edits;
        uint256[1120] pixels;
        uint256[1120] under;
        bytes raw;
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
        DesignCatalog catalog = IPortraitCatalog(wardrobe).catalog();
        Drawing memory d;
        if (rig >= 13) {
            (rig,d.edits[5]) = catalog.layer(13,rig);
            require(d.edits[5].length != 0);
        }
        require(rig < 13);
        require(rig == 10 ? hair == 0 && iris == 0 && dye == 0 : hair != 0 && iris != 0);
        if (outfit != 0) outfit = _resolve(d,catalog,1,outfit);
        if (hat != 0) hat = _resolve(d,catalog,2,hat);
        if (hair != 0) hair = _resolve(d,catalog,3,hair);
        if (iris != 0) iris = _resolve(d,catalog,4,iris);
        d.rig=rig; d.dye=dye; d.iris=iris;
        d.raw = _atlas();
        _compose(d,hair,outfit,hat);
        _index(d,d.pixels);
        return string.concat("data:image/svg+xml;base64,", Base64.encode(_svg(d,d.raw)));
    }

    function _resolve(Drawing memory d,DesignCatalog catalog,uint8 kind,uint8 id) private view returns(uint8) {
        (uint16 base,bytes memory data) = catalog.layer(kind,id);
        require(base != 0);
        d.edits[kind] = data;
        return uint8(base);
    }

    // Each of the 13 * 11 rows has 16 lanes. The last 1144 bytes tag the
    // lanes in occlusion order, two per byte. 6 is back hair, 7 is face.
    function _compose(Drawing memory d,uint256 hair,uint256 outfit,uint256 hat) private pure {
        bytes memory raw = d.raw;
        uint256 offset = (d.rig*11+(hair==0 ? 0 : hair-1))*16;
        uint256 row = _u16(raw,2) + offset;
        uint256 tags = raw.length - 1144 + offset/2;
        uint256 options = _u16(raw,4)+outfit*6+hat;
        unchecked {
            for (uint256 i; i<16; ++i) {
                uint256 layer = uint8(raw[row+i]);
                if (layer==0) break;
                if (layer>=192) layer=uint8(raw[options+(layer-192)*72]);
                uint256 tag=(uint8(raw[tags+i/2])>>(4*(i&1)))&15;
                // A bald hairstyle is a legitimate empty template. Inactive
                // outfit lanes, however, must not draw the same garment twice.
                if (layer==0 && tag!=3 && tag!=4) continue;
                uint256 kind=tag==6?3:tag==7?5:tag;
                bytes memory data=d.edits[kind];
                bool patch = tag<=5 && data.length!=0;
                if (patch) {
                    uint256[1120] memory a=d.under;
                    uint256[1120] memory b=d.pixels;
                    assembly ("memory-safe") { mcopy(a,b,35840) }
                }
                if (tag==7 || data.length==0 || uint8(data[0])<128) _paintLayer(d,layer,data,kind);
                if (patch) _patch(d,data,kind);
            }
        }
    }

    function _ink(Drawing memory d,uint256 kind,uint256 rgb) private pure returns (uint256 code) {
        uint256[80] memory inks=d.inks;
        require(kind>0 && kind<=5);
        // A recipe can contain 512 edits. Search its bounded sixteen-word
        // segment directly, storing RGB + 1 so black is distinct from empty.
        assembly ("memory-safe") {
            let at := add(inks,shl(9,sub(kind,1)))
            let end := add(at,512)
            let value := add(rgb,1)
            for {} lt(at,end) { at := add(at,32) } {
                let old := mload(at)
                if or(iszero(old),eq(old,value)) { break }
            }
            if eq(at,end) { revert(0,0) }
            mstore(at,value)
            code := add(304,shr(5,sub(at,inks)))
        }
    }

    function _paintLayer(Drawing memory d,uint256 layer,bytes memory data,uint256 kind) private pure {
        bytes memory raw=d.raw;
        uint256 pos=_u16(raw,6)+2*layer;
        uint256 end=_u16(raw,pos+2);
        uint256 n=data.length==0?0:uint8(data[0])&127;
        unchecked {
            for (uint256 p=_u16(raw,pos);p<end;p+=3) {
                uint256 span=_rgb(raw,p);
                uint256 start=span>>13;
                uint256 last=start+((span>>9)&15);
                uint256 color=span&511;
                if (n!=0) {
                    uint256 rgb=_swatch(d,raw,color);
                    for(uint256 j=1;j<=6*n;j+=6) {
                        if (_rgb(data,j)!=rgb) continue;
                        color=_ink(d,kind,_rgb(data,j+3));
                        break;
                    }
                }
                for (uint256 j=start;j<=last;++j) d.pixels[j]=color;
            }
        }
    }

    function _patch(Drawing memory d,bytes memory data,uint256 kind) private pure {
        unchecked {
            uint256 begin=1+6*uint256(uint8(data[0])&127);
            for(uint256 p=begin;p<data.length;p+=5) {
                uint256 index=_u16(data,p);
                uint256 at=index&32767;
                if(at>=1120) break; // lower legs are outside the NFT bust
                d.pixels[at]=index>=32768?d.under[at]:_ink(d,kind,_rgb(data,p+2));
            }
        }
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
        if(c<304) return _rgb(raw,_u16(raw,0)+3*c);
        if(c<384) return d.inks[c-304]-1;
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
        uint256 top = 35;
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
                top = y;
            }
        }
        d.size = top < 5 ? 37 - top : 32;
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
        require(end <= out.length);
        // Every path repeats five integer coordinates in [0,1024].
        assembly ("memory-safe") {
            let start := add(add(out,32),p)
            for { let i := add(add(out,32),end) } gt(i,start) {} {
                i := sub(i,1)
                mstore8(i,add(48,mod(value,10)))
                value := div(value,10)
            }
        }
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
