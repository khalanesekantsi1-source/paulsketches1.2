import { expect, test, vi } from "vitest";
import * as THREE from "three";
import { releaseWhenSent } from "./pictures";

const picture = () => ({ width: 4, height: 4, close: vi.fn() });
const model = (...textures: THREE.Texture[]) => {
  const group = new THREE.Group();
  textures.forEach((map) => group.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map }))));
  return group;
};
const sent = (texture: THREE.Texture) => texture.onUpdate?.(texture);

test("a model's picture is let go once the graphics chip has it", () => {
  const image = picture(), texture = new THREE.Texture(image);
  releaseWhenSent(model(texture));
  expect(image.close).not.toHaveBeenCalled();
  sent(texture);
  expect(image.close).toHaveBeenCalledOnce();
});

test("a picture that two textures share waits for both", () => {
  const image = picture(), one = new THREE.Texture(image), other = one.clone();
  releaseWhenSent(model(one, other, one));
  sent(one);
  expect(image.close).not.toHaveBeenCalled();
  sent(other);
  expect(image.close).toHaveBeenCalledOnce();
});

test("ordinary images have nothing to let go", () => {
  const texture = new THREE.Texture({ width: 4, height: 4 });
  releaseWhenSent(model(texture));
  expect(() => sent(texture)).not.toThrow();
});
