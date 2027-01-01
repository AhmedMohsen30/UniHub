from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select

from api.db import ActionProposal, Exchange, Note, ResourceVersion
from api.tests.test_assistant import prepare_chat, submit, thread
from api.tests.test_library import API, action, login


@pytest.fixture
def grounded_chat(client, library, monkeypatch):
    return prepare_chat(client, library, monkeypatch)


def propose(client, path, reply, status=201, **changes):
    response = client.post(
        API + "/actions",
        json={
            "kind": "save_note",
            "conversation_id": int(path.split("/")[-2]),
            "message_id": reply["messageId"],
            **changes,
        },
    )
    assert response.status_code == status, response.text
    return response.json()


def transition(client, proposal, verb, status=200, **changes):
    response = client.post(
        API + f"/actions/{proposal['id']}/{verb}",
        json={"expected_revision": proposal["revision"], **changes},
    )
    assert response.status_code == status, response.text
    return response.json() if status != 204 else None


def stored_notes(db, proposal):
    return db.scalar(select(func.count()).where(Note.proposal_id == proposal["id"]))


def test_preview_and_cancel(client, grounded_chat, db):
    path, ctx, _ = grounded_chat
    answer = submit(client, path, ctx, "Explain circular wait here")
    proposal = propose(client, path, answer)
    assert proposal["kind"] == "save_note" and proposal["state"] == "pending"
    assert proposal["payload"]["text"] == answer["text"]
    assert proposal["payload"]["title"] == answer["question"]["text"]
    assert [
        {k: v for k, v in item.items() if k != "quote"} for item in answer["citations"]
    ] == proposal["payload"]["citations"]
    assert stored_notes(db, proposal) == 0
    transition(client, proposal, "cancel", 204)
    transition(client, proposal, "cancel", 204)
    assert transition(client, proposal, "confirm", 409)["detail"] == "preview_closed"
    assert stored_notes(db, proposal) == 0


def test_replacement_replay_and_owner_isolation(client, grounded_chat, db):
    path, ctx, _ = grounded_chat
    answer = submit(client, path, ctx, "Explain circular wait here")
    proposal = propose(client, path, answer)
    transition(client, proposal, "confirm", 422, payload={"text": "substituted"})
    transition(client, proposal, "confirm", 422, message_id=answer["messageId"])
    assert stored_notes(db, proposal) == 0
    login(client, 1)
    propose(client, path, answer, 404)
    propose(client, thread(client), answer, 404)
    transition(client, proposal, "confirm", 404)
    transition(client, proposal, "cancel", 404)
    endpoint = API + f"/actions/{proposal['id']}"
    body = {"expected_revision": proposal["revision"], "title": "  Study this example  "}
    assert client.patch(endpoint, json=body).status_code == 404
    login(client, 0)
    edited = client.patch(endpoint, json=body)
    assert edited.status_code == 200, edited.text
    replacement = edited.json()
    assert replacement["id"] == proposal["id"]
    assert replacement["revision"] == proposal["revision"] + 1
    assert replacement["payload"] == {**proposal["payload"], "title": "Study this example"}
    assert transition(client, proposal, "confirm", 409)["detail"] == "stale_preview"
    assert stored_notes(db, proposal) == 0
    outcome = transition(client, replacement, "confirm")
    assert transition(client, replacement, "confirm") == outcome
    assert transition(client, proposal, "confirm", 409)["detail"] == "stale_preview"
    assert stored_notes(db, proposal) == 1
    note_endpoint = API + f"/me/notes/{outcome['note_id']}"
    note = client.get(note_endpoint).json()
    assert note == {
        "id": outcome["note_id"],
        **replacement["payload"],
        "citations": [{**ref, "available": True} for ref in replacement["payload"]["citations"]],
    }
    login(client, 1)
    assert client.get(note_endpoint).status_code == 404
    assert outcome["note_id"] not in [
        row["id"] for row in client.get(API + "/me/notes").json()["items"]
    ]
    login(client, 2)
    assert client.get(note_endpoint).status_code == 403


def test_expiry_and_source_revision(client, grounded_chat, db):
    path, ctx, _ = grounded_chat
    answer = submit(client, path, ctx, "Explain circular wait here")
    expired = propose(client, path, answer)
    db.get(ActionProposal, expired["id"]).expires_at = datetime.now(UTC) - timedelta(seconds=1)
    db.commit()
    assert transition(client, expired, "confirm", 409)["detail"] == "preview_expired"
    assert stored_notes(db, expired) == 0
    stale_source = propose(client, path, answer)
    version = db.scalar(
        select(ResourceVersion).where(
            ResourceVersion.resource_id == ctx["resourceId"],
            ResourceVersion.version == ctx["version"],
        )
    )
    assert version is not None
    version.revision += 1
    db.commit()
    assert transition(client, stale_source, "confirm", 409)["detail"] == "stale_preview"
    assert stored_notes(db, stale_source) == 0
    stale_message = propose(client, path, answer)
    db.get(Exchange, answer["messageId"]).revision += 1
    db.commit()
    assert transition(client, stale_message, "confirm", 409)["detail"] == "stale_preview"
    assert stored_notes(db, stale_message) == 0


def test_withdrawal_and_unsupported_answer(client, grounded_chat, db, monkeypatch):
    path, ctx, locator = grounded_chat
    answer = submit(client, path, ctx, "Explain circular wait here")
    unsupported = submit(client, path, ctx, "What is the optimal CPU time quantum?")
    assert propose(client, path, unsupported, 409)["detail"] == "answer_unsupported"
    monkeypatch.setenv("UNIHUB_PROVIDER_MODE", "unavailable")
    search = submit(client, path, ctx, "Explain circular wait here")
    assert search["state"] == "generation_unavailable" and search["excerpts"]
    assert propose(client, path, search, 409)["detail"] == "answer_unsupported"
    propose(client, path, answer, 422, kind="save_card")
    saved = propose(client, path, answer)
    pending = propose(client, path, answer)
    result = transition(client, saved, "confirm")

    login(client, 2)
    action(client, locator, "revoke")
    login(client, 0)
    note = client.get(API + f"/me/notes/{result['note_id']}").json()
    assert note["text"] == saved["payload"]["text"]
    assert all(not ref["available"] for ref in note["citations"])
    assert transition(client, saved, "confirm") == result
    assert transition(client, pending, "confirm", 409)["detail"] == "source_unavailable"
    assert propose(client, path, answer, 409)["detail"] == "source_unavailable"
    assert stored_notes(db, pending) == 0 and stored_notes(db, saved) == 1
