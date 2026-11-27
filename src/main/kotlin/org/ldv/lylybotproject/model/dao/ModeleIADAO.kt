package org.ldv.lylybotproject.model.dao

import org.ldv.lylybotproject.model.entity.ModeleIA
import org.springframework.data.jpa.repository.JpaRepository

interface ModeleIADAO : JpaRepository<ModeleIA, Long> {
    fun findByFournisseurIsNull(): List<ModeleIA>
}

