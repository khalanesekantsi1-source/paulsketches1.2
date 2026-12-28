"""Clears the renderer's grain with Open Image Denoise, which comes inside Blender.

build.py calls this. To clean saved light again without baking:
  blender -b -P gallery-source/denoise.py
"""
import ctypes, pathlib
import bpy
import numpy as np

WORK = pathlib.Path(__file__).resolve().parent / "work"


def denoise(light):
    lib = ctypes.CDLL(str(pathlib.Path(bpy.app.binary_path).parent / "blender.shared" / "OpenImageDenoise.dll"))
    ptr, size, text = ctypes.c_void_p, ctypes.c_size_t, ctypes.c_char_p
    lib.oidnNewDevice.restype = lib.oidnNewFilter.restype = ptr
    lib.oidnNewDevice.argtypes = [ctypes.c_int]
    lib.oidnCommitDevice.argtypes = lib.oidnCommitFilter.argtypes = lib.oidnExecuteFilter.argtypes = [ptr]
    lib.oidnReleaseFilter.argtypes = lib.oidnReleaseDevice.argtypes = [ptr]
    lib.oidnNewFilter.argtypes = [ptr, text]
    lib.oidnSetSharedFilterImage.argtypes = [ptr, text, ptr, ctypes.c_int, size, size, size, size, size]
    lib.oidnGetDeviceError.argtypes = [ptr, ctypes.POINTER(text)]
    source = np.ascontiguousarray(light, np.float32)
    result = np.empty_like(source)
    height, width = source.shape[:2]
    device = lib.oidnNewDevice(0)
    lib.oidnCommitDevice(device)
    work = lib.oidnNewFilter(device, b"RT")
    lib.oidnSetFilterBool.argtypes = [ptr, text, ctypes.c_bool]
    lib.oidnSetFilterBool(work, b"hdr", True)
    for name, image in ((b"color", source), (b"output", result)):
        lib.oidnSetSharedFilterImage(work, name, image.ctypes.data, 3, width, height, 0, 0, 0)
    lib.oidnCommitFilter(work)
    lib.oidnExecuteFilter(work)
    message = text()
    if lib.oidnGetDeviceError(device, ctypes.byref(message)):
        raise RuntimeError(message.value.decode())
    lib.oidnReleaseFilter(work)
    lib.oidnReleaseDevice(device)
    return result


if __name__ == "__main__":
    for path in WORK.glob("*-light.npy"):
        light = np.load(path)
        light[..., :3] = denoise(light[..., :3])
        np.save(path, light)
        print("CLEANED", path.name)
