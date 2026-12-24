import { readBasket } from './basket';

describe('basket in storage', () => {
  it('reads what it wrote', () => {
    const b = { lengths: [{ colourId: 1, cm: 200 }], remnants: [4], samples: [2, 3] };
    expect(readBasket(JSON.stringify(b))).toEqual(b);
  });
  it('survives nonsense', () => {
    const empty = { lengths: [], remnants: [], samples: [] };
    for (const text of [null, '', 'null', '{', '[]', '"x"', '{"lengths":[null,{"cm":"9"}],"remnants":["a"],"samples":[1.5]}']) expect(readBasket(text)).toEqual(empty);
    expect(readBasket('{"samples":[1,2,3,4,5,6,7]}').samples).toHaveLength(5);
  });
});
