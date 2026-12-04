import type { ScopeVariable } from "../../ipc";
import { actionsFor } from "./actions";

const variable = (over: Partial<ScopeVariable>): ScopeVariable => ({
  name: "base",
  value: "http://localhost",
  source: "environment",
  secret: false,
  set: true,
  ...over,
});

const inCollection = { collection: true, environment: true };

describe("what a variable's hover card offers", () => {
  it("copies a plain value and edits it where it is defined", () => {
    expect(actionsFor(variable({}), inCollection)).toEqual({
      copy: "plain",
      edit: { place: "environment", label: "Edit in environment" },
    });
    expect(actionsFor(variable({ source: "local" }), inCollection).edit?.place).toBe("environment");
    expect(actionsFor(variable({ source: "collection" }), inCollection).edit).toEqual({
      place: "collection",
      label: "Edit collection variables",
    });
    expect(actionsFor(variable({ source: "request" }), inCollection).edit).toEqual({
      place: "request",
      label: "Edit request variables",
    });
  });

  it("copies a secret through the backend only once it has a value", () => {
    const secret = variable({ value: null, secret: true });

    expect(actionsFor(secret, inCollection).copy).toBe("secret");
    expect(actionsFor({ ...secret, set: false }, inCollection)).toEqual({
      copy: null,
      edit: { place: "environment", label: "Set in environment" },
    });
  });

  it("offers to define an unknown variable where it would apply", () => {
    expect(actionsFor(undefined, inCollection)).toEqual({
      copy: null,
      edit: { place: "environment", label: "Define in environment" },
    });
    expect(actionsFor(undefined, { collection: true, environment: false }).edit).toEqual({
      place: "collection",
      label: "Define in collection variables",
    });
    expect(actionsFor(undefined, { collection: false, environment: false }).edit).toEqual({
      place: "request",
      label: "Define in request variables",
    });
  });

  it("has nothing to edit for generated, captured or example values", () => {
    expect(actionsFor(variable({ source: "dynamic", value: null }), inCollection)).toEqual({
      copy: null,
      edit: null,
    });
    expect(actionsFor(variable({ source: "runtime" }), inCollection)).toEqual({
      copy: "plain",
      edit: null,
    });
    expect(actionsFor(variable({ source: "example" }), inCollection).edit).toBeNull();
  });
});
