"""Asset registry: @asset("name") registers a builder that returns the objects to export."""
REGISTRY = {}


def asset(name):
    def deco(fn):
        REGISTRY[name] = fn
        return fn
    return deco
