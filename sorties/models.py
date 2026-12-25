"""Les tables de Djocho décrites en Python.

managed = False : Django lit et écrit dans les tables qui existent déjà sur Neon,
mais ne les crée, ne les modifie et ne les supprime jamais.
Les suppressions « en cascade » sont faites par PostgreSQL lui-même (DO_NOTHING ici).
"""
import uuid

from django.db import models
from django.utils import timezone


class Compte(models.Model):
    """Organisateur : il crée des sorties. Le mot de passe n'est jamais stocké, seulement son empreinte."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    email = models.TextField(unique=True)
    name = models.TextField()
    empreinte = models.TextField(db_column="pass")
    avatar = models.TextField(null=True)   # photo de profil (facultative)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = "app_users"


class Session(models.Model):
    """Connexion d'un organisateur : la base ne garde que l'empreinte du jeton du cookie."""
    token_hash = models.TextField(primary_key=True)
    compte = models.ForeignKey(Compte, on_delete=models.DO_NOTHING, db_column="user_id")
    expires_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = "app_sessions"


class Sortie(models.Model):
    """Une sortie, avec son lien unique (slug) et son code d'accès à 6 chiffres."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    slug = models.TextField(unique=True)
    access_code = models.TextField()
    owner = models.ForeignKey(Compte, on_delete=models.DO_NOTHING, db_column="owner_id")
    titre = models.TextField(default="DJOCHO")
    date_event = models.TextField(default="")
    lieu = models.TextField(default="")
    infos = models.TextField(default="")
    type = models.TextField(default="barbecue")
    rdv = models.TextField(default="")
    details = models.JSONField(default=dict)
    pay_label = models.TextField(default="")
    pay_part = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    pay_link = models.TextField(default="")
    pay_link_at = models.DateTimeField(null=True)
    logo = models.TextField(null=True)
    rev = models.BigIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = "events"


class Element(models.Model):
    """Une ligne de la liste (boisson, billet, transport…)."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    sortie = models.ForeignKey(Sortie, on_delete=models.DO_NOTHING, db_column="event_id")
    categorie = models.TextField()
    nom = models.TextField()
    quantite = models.TextField(default="")
    montant = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    valide = models.BooleanField(default=False)
    checked_by = models.TextField(default="")
    added_by = models.TextField(default="")
    photo_by = models.TextField(default="")
    photo = models.TextField(null=True)
    lien = models.TextField(default="")
    note = models.TextField(default="")
    heure = models.TextField(default="")
    adresse = models.TextField(default="")
    mode = models.TextField(default="")
    membres = models.TextField(default="")
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = "event_items"


class Participant(models.Model):
    """Réponse d'un invité. secret_hash : empreinte du jeton qui lui permet de changer SA réponse."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    sortie = models.ForeignKey(Sortie, on_delete=models.DO_NOTHING, db_column="event_id")
    nom = models.TextField()
    accompagnants = models.IntegerField(default=0)
    statut = models.TextField(default="oui")
    secret_hash = models.TextField(null=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = "event_participants"


class Paiement(models.Model):
    """Cotisation reçue, confirmée par l'organisateur (Djocho ne touche jamais à l'argent)."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    sortie = models.ForeignKey(Sortie, on_delete=models.DO_NOTHING, db_column="event_id")
    nom = models.TextField()
    montant = models.DecimalField(max_digits=10, decimal_places=2)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        managed = False
        db_table = "event_payments"

# Les tables app_login_fail et event_code_fail (essais ratés) n'ont pas de clé primaire :
# elles sont lues et écrites en SQL paramétré dans securite.py.
