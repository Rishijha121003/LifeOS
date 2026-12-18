from fastapi.testclient import TestClient


def test_sticky_notes_crud_search_pin_archive_and_convert(client: TestClient):
    # 1. Create a sticky note with initial checklist items
    create_res = client.post("/api/v1/notes/", json={
        "title": "Tomorrow Study Ideas",
        "content": "Focus on trees and system design",
        "color": "lavender",
        "pinned": True,
        "checklist_items": [
            {"text": "Solve 3 binary tree problems", "order_index": 0},
            {"text": "Review consistent hashing notes", "order_index": 1},
        ]
    })
    assert create_res.status_code == 201
    note = create_res.json()
    note_id = note["id"]
    assert note["color"] == "lavender"
    assert note["pinned"] is True
    assert len(note["checklist_items"]) == 2
    item_id = note["checklist_items"][0]["id"]

    # 2. Invalid color rejected
    bad_color = client.post("/api/v1/notes/", json={"title": "Bad", "color": "neon_blue"})
    assert bad_color.status_code == 422

    # 3. Search notes by checklist item text & color filter
    search_res = client.get("/api/v1/notes/?search=hashing&color=lavender")
    assert search_res.status_code == 200
    assert len(search_res.json()) == 1
    assert search_res.json()[0]["id"] == note_id

    # 4. Update note title/color & add checklist item
    patch_res = client.patch(f"/api/v1/notes/{note_id}", json={
        "title": "Updated Study Ideas",
        "color": "sage",
        "pinned": False,
    })
    assert patch_res.status_code == 200
    assert patch_res.json()["color"] == "sage"
    assert patch_res.json()["pinned"] is False

    add_item_res = client.post(f"/api/v1/notes/{note_id}/items", json={"text": "Read DDIA Ch 6"})
    assert add_item_res.status_code == 201
    item3_id = add_item_res.json()["id"]

    # Toggle checklist item checked
    check_res = client.patch(f"/api/v1/notes/items/{item3_id}", json={"checked": True})
    assert check_res.status_code == 200
    assert check_res.json()["checked"] is True

    # 5. Convert checklist item into a LifeOS task
    conv_res = client.post(f"/api/v1/notes/items/{item_id}/convert-to-task", json={
        "due_date": "2026-12-08",
        "time_block": "morning",
        "priority": "high",
        "estimated_duration_minutes": 45,
    })
    assert conv_res.status_code == 201
    conv_data = conv_res.json()
    assert conv_data["task"]["title"] == "Solve 3 binary tree problems"
    assert conv_data["task"]["due_date"] == "2026-12-08"
    assert conv_data["task"]["time_block"] == "morning"
    assert conv_data["task"]["original_due_date"] == "2026-12-08"
    assert conv_data["item"]["converted_task_id"] == conv_data["task"]["id"]

    # Verify task appears in tasks list
    tasks_res = client.get("/api/v1/tasks/")
    assert any(t["id"] == conv_data["task"]["id"] for t in tasks_res.json())

    # 6. Archive note and filter archived vs active
    arch_res = client.patch(f"/api/v1/notes/{note_id}", json={"archived": True})
    assert arch_res.status_code == 200
    assert len(client.get("/api/v1/notes/?archived=false").json()) == 0
    assert len(client.get("/api/v1/notes/?archived=true").json()) == 1

    # 7. Delete checklist item & note
    assert client.delete(f"/api/v1/notes/items/{item3_id}").status_code == 204
    assert client.delete(f"/api/v1/notes/{note_id}").status_code == 204
    assert client.get(f"/api/v1/notes/{note_id}").status_code == 404


def test_sticky_board_layout_dates_colors_and_no_duplicate_conversion(client: TestClient):
    # 1. Create a Sky blue note associated with a planned_date and checklist item
    res1 = client.post("/api/v1/notes/", json={
        "title": "Pinboard Architecture",
        "content": "Sketch spatial layout",
        "color": "blue",
        "planned_date": "2026-12-08",
        "checklist_items": [
            {"text": "Finalize drag bounds", "order_index": 0},
        ],
    })
    assert res1.status_code == 201
    n1 = res1.json()
    assert n1["color"] == "blue"
    assert n1["planned_date"] == "2026-12-08"
    assert n1["pos_x"] >= 0
    assert n1["pos_y"] >= 0
    assert n1["width"] == 244
    assert n1["height"] == 248
    assert n1["z_index"] >= 1
    assert isinstance(n1["rotation"], float)

    # Second auto-staggered note should not overlap the exact same x/y
    res2 = client.post("/api/v1/notes/", json={
        "title": "Groceries",
        "color": "pink",
    })
    assert res2.status_code == 201
    n2 = res2.json()
    assert n2["pos_x"] != n1["pos_x"] or n2["pos_y"] != n1["pos_y"]
    assert n2["z_index"] > n1["z_index"]

    # 2. Update position, size, z_index, rotation, and clear planned_date to None
    patch_res = client.patch(f"/api/v1/notes/{n1['id']}", json={
        "pos_x": 140,
        "pos_y": 88,
        "width": 310,
        "height": 290,
        "z_index": 9,
        "rotation": -1.25,
        "planned_date": None,
    })
    assert patch_res.status_code == 200

    refetched = client.get(f"/api/v1/notes/{n1['id']}").json()
    assert refetched["pos_x"] == 140
    assert refetched["pos_y"] == 88
    assert refetched["width"] == 310
    assert refetched["height"] == 290
    assert refetched["z_index"] == 9
    assert refetched["rotation"] == -1.25
    assert refetched["planned_date"] is None

    # 3. Convert checklist item twice -> zero duplicate tasks
    item_id = refetched["checklist_items"][0]["id"]
    conv1 = client.post(f"/api/v1/notes/items/{item_id}/convert-to-task", json={
        "due_date": "2026-12-09",
        "time_block": "afternoon",
        "priority": "high",
    })
    assert conv1.status_code == 201
    task_id = conv1.json()["task"]["id"]

    conv2 = client.post(f"/api/v1/notes/items/{item_id}/convert-to-task", json={
        "due_date": "2026-12-09",
        "time_block": "afternoon",
        "priority": "high",
    })
    assert conv2.status_code == 201
    assert conv2.json()["task"]["id"] == task_id

    all_tasks = [t for t in client.get("/api/v1/tasks/").json() if t["title"] == "Finalize drag bounds"]
    assert len(all_tasks) == 1

    # Cleanup
    assert client.delete(f"/api/v1/notes/{n1['id']}").status_code == 204
    assert client.delete(f"/api/v1/notes/{n2['id']}").status_code == 204


def test_sticky_note_categories_duplicate_and_sync(client: TestClient):
    # 1. Create note with preset category & checklist
    create_res = client.post("/api/v1/notes/", json={
        "title": "System Design Prep",
        "content": "Review replication and sharding",
        "color": "sage",
        "category": "Study",
        "planned_date": "2026-12-08",
        "pinned": True,
        "checklist_items": [
            {"text": "Read consensus chapter", "checked": False, "order_index": 0},
            {"text": "Sketch cache topology", "checked": True, "order_index": 1},
        ],
    })
    assert create_res.status_code == 201
    orig = create_res.json()
    assert orig["category"] == "Study"

    # Convert one checklist item on original note
    conv_res = client.post(
        f"/api/v1/notes/items/{orig['checklist_items'][0]['id']}/convert-to-task",
        json={"due_date": "2026-12-08", "time_block": "morning"},
    )
    assert conv_res.status_code == 201

    # 2. Filter by category (case-insensitive) & search by category text
    by_cat = client.get("/api/v1/notes/?category=study")
    assert by_cat.status_code == 200
    assert len(by_cat.json()) == 1
    assert by_cat.json()[0]["id"] == orig["id"]

    by_search = client.get("/api/v1/notes/?search=Study")
    assert len(by_search.json()) == 1

    # 3. Duplicate note -> offset pos, fresh z_index, unpinned, independent checklist items
    dup_res = client.post(f"/api/v1/notes/{orig['id']}/duplicate")
    assert dup_res.status_code == 201
    dup = dup_res.json()
    assert dup["id"] != orig["id"]
    assert dup["title"] == "System Design Prep (Copy)"
    assert dup["color"] == "sage"
    assert dup["category"] == "Study"
    assert dup["planned_date"] == "2026-12-08"
    assert dup["pinned"] is False
    assert dup["pos_x"] == orig["pos_x"] + 28
    assert dup["pos_y"] == orig["pos_y"] + 28
    assert dup["z_index"] > orig["z_index"]
    assert len(dup["checklist_items"]) == 2
    assert dup["checklist_items"][0]["text"] == "Read consensus chapter"
    assert dup["checklist_items"][0]["converted_task_id"] is None
    assert dup["checklist_items"][1]["checked"] is True

    # 4. Update custom category & clear category to None
    custom_res = client.patch(f"/api/v1/notes/{dup['id']}", json={"category": "Deep Reading"})
    assert custom_res.status_code == 200
    assert custom_res.json()["category"] == "Deep Reading"

    clear_res = client.patch(f"/api/v1/notes/{dup['id']}", json={"category": "   "})
    assert clear_res.status_code == 200
    assert clear_res.json()["category"] is None

    # 5. Archive & restore verification
    arch = client.patch(f"/api/v1/notes/{dup['id']}", json={"archived": True})
    assert arch.status_code == 200 and arch.json()["archived"] is True
    assert client.get(f"/api/v1/notes/{dup['id']}").json()["archived"] is True
    rest = client.patch(f"/api/v1/notes/{dup['id']}", json={"archived": False})
    assert rest.status_code == 200 and rest.json()["archived"] is False

    # Cleanup
    assert client.delete(f"/api/v1/notes/{orig['id']}").status_code == 204
    assert client.delete(f"/api/v1/notes/{dup['id']}").status_code == 204
